import mongoose from "mongoose";
import Order from "./order.model.js";
import MenuItem from "../menu/menu.model.js";
import ApiError from "../../common/utils/api-error.js";
import { getIO } from "../../common/socket/socket.js";

const TAX_RATE = 0.05; // 5% GST
const STATUS_ORDER = ["received", "preparing", "ready", "served"];

const roundCurrency = (amount) => Math.round(amount * 100) / 100;

/**
 * Resolve & validate item prices against the database MenuItem collection
 * whenever items exist in DB, and always compute subtotal/tax/total server-side.
 */
const sanitizeAndPriceItems = async (rawItems, restaurantSlug) => {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw ApiError.badRequest("Order must contain at least one item");
  }

  const objectIds = rawItems
    .map((item) => item.menuItemId)
    .filter((id) => typeof id === "string" && mongoose.Types.ObjectId.isValid(id));

  const dbItems =
    objectIds.length > 0
      ? await MenuItem.find({ _id: { $in: objectIds }, restaurantSlug }).lean()
      : [];
  const dbMap = new Map(dbItems.map((doc) => [doc._id.toString(), doc]));

  let subtotal = 0;

  const validatedItems = rawItems.map((item) => {
    const qty = Number(item.quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
      throw ApiError.badRequest("Item quantity must be an integer between 1 and 50");
    }

    const dbItem = dbMap.get(String(item.menuItemId));
    if (dbItem) {
      if (!dbItem.isAvailable) {
        throw ApiError.badRequest(`"${dbItem.name}" is currently unavailable`);
      }

      // Recompute customization extras from DB options if defined
      const validatedCustomizations = Array.isArray(item.customizations)
        ? item.customizations.map((cust) => {
            const dbGroup = dbItem.customizations?.find((g) => g.id === cust.customizationId);
            const dbOpt = dbGroup?.options?.find((o) => o.label === cust.value || o.id === cust.value);
            const extraPrice = dbOpt ? Math.max(0, Number(dbOpt.extraPrice) || 0) : 0;
            return {
              customizationId: String(cust.customizationId || ""),
              label: String(dbGroup?.label || cust.label || ""),
              value: String(dbOpt?.label || cust.value || ""),
              extraPrice,
            };
          })
        : [];

      const extrasPerUnit = validatedCustomizations.reduce((s, c) => s + c.extraPrice, 0);
      const unitPrice = roundCurrency(Number(dbItem.price) + extrasPerUnit);
      subtotal += unitPrice * qty;

      return {
        menuItemId: dbItem._id.toString(),
        name: dbItem.name,
        price: unitPrice,
        quantity: qty,
        customizations: validatedCustomizations,
        specialInstructions: String(item.specialInstructions || "").slice(0, 300),
      };
    }

    // Fallback for static menu items if DB menu has not yet been seeded
    const fallbackPrice = Number(item.price);
    if (!Number.isFinite(fallbackPrice) || fallbackPrice <= 0) {
      throw ApiError.badRequest(`Invalid price for item "${item.name || item.menuItemId}"`);
    }

    const validatedCustomizations = Array.isArray(item.customizations)
      ? item.customizations.map((cust) => ({
          customizationId: String(cust.customizationId || ""),
          label: String(cust.label || ""),
          value: String(cust.value || ""),
          extraPrice: Math.max(0, Number(cust.extraPrice) || 0),
        }))
      : [];

    const unitPrice = roundCurrency(fallbackPrice);
    subtotal += unitPrice * qty;

    return {
      menuItemId: String(item.menuItemId),
      name: String(item.name || "Menu Item").slice(0, 120),
      price: unitPrice,
      quantity: qty,
      customizations: validatedCustomizations,
      specialInstructions: String(item.specialInstructions || "").slice(0, 300),
    };
  });

  subtotal = roundCurrency(subtotal);
  const tax = roundCurrency(subtotal * TAX_RATE);
  const total = roundCurrency(subtotal + tax);

  return { validatedItems, subtotal, tax, total };
};

/**
 * Create a new order tied to a guest session.
 * Emits 'order:new' to the admin room via Socket.io.
 */
const createOrder = async ({
  tableNumber,
  restaurantSlug,
  guestId,
  items,
  specialInstructions = "",
}) => {
  const { validatedItems, subtotal, tax, total } = await sanitizeAndPriceItems(
    items,
    restaurantSlug
  );

  const order = await Order.create({
    tableNumber: String(tableNumber).trim(),
    restaurantSlug: String(restaurantSlug).trim(),
    guest: guestId,
    items: validatedItems,
    subtotal,
    tax,
    total,
    specialInstructions: String(specialInstructions || "").slice(0, 500),
    status: "received",
  });

  // Populate guest name for admin card display
  await order.populate("guest", "name tableNumber");

  // Emit to admin room in real-time
  try {
    getIO().to("admin").emit("order:new", order);
  } catch {
    // Socket may not be in use in tests — don't crash
  }

  return order;
};

/**
 * Get all orders for a specific table (guest use).
 */
const getOrdersByTable = async (tableNumber, restaurantSlug) => {
  const filter = { tableNumber: String(tableNumber).trim() };
  if (restaurantSlug) filter.restaurantSlug = String(restaurantSlug).trim();
  return Order.find(filter).sort({ createdAt: -1 });
};

/**
 * Update order status (admin use). Enforces forward-only progression and
 * emits 'order:status' to both the table room and admin room.
 */
const updateOrderStatus = async (orderId, status) => {
  if (!STATUS_ORDER.includes(status)) {
    throw ApiError.badRequest(`Invalid status. Must be one of: ${STATUS_ORDER.join(", ")}`);
  }

  const order = await Order.findById(orderId).populate("guest", "name tableNumber");
  if (!order) throw ApiError.notfound("Order not found");

  const currentIdx = STATUS_ORDER.indexOf(order.status);
  const nextIdx = STATUS_ORDER.indexOf(status);
  if (nextIdx < currentIdx) {
    throw ApiError.badRequest(
      `Cannot move order backwards from "${order.status}" to "${status}"`
    );
  }

  if (order.status !== status) {
    order.status = status;
    await order.save();
  }

  // Notify both the guest's table room and all connected admins
  try {
    const payload = { orderId: order._id.toString(), status: order.status };
    const tableRoom = `table-${String(order.tableNumber).trim()}`;
    getIO().to(tableRoom).to("admin").emit("order:status", payload);
  } catch {
    // Safe to ignore in non-socket contexts
  }

  return order;
};

/**
 * Mark a guest's unsettled orders at their table as settled.
 */
const settleTableOrders = async ({ guestId, tableNumber, restaurantSlug, paymentMethod, tipAmount = 0 }) => {
  const validMethods = ["upi", "card", "cash"];
  if (!validMethods.includes(paymentMethod)) {
    throw ApiError.badRequest(`Payment method must be one of: ${validMethods.join(", ")}`);
  }
  const safeTip = Math.max(0, Number(tipAmount) || 0);

  const result = await Order.updateMany(
    {
      guest: guestId,
      tableNumber: String(tableNumber).trim(),
      restaurantSlug: String(restaurantSlug).trim(),
      isSettled: { $ne: true },
    },
    {
      $set: {
        isSettled: true,
        paymentMethod,
        tipAmount: safeTip,
        settledAt: new Date(),
      },
    }
  );

  return { settledCount: result.modifiedCount };
};

/**
 * Get all orders — admin use. Supports filtering by status and tableNumber.
 */
const getAllOrders = async ({ status, tableNumber, restaurantSlug, limit = 100, skip = 0 } = {}) => {
  const filter = {};
  if (status) filter.status = status;
  if (tableNumber) filter.tableNumber = tableNumber;
  if (restaurantSlug) filter.restaurantSlug = restaurantSlug;

  return Order.find(filter)
    .populate("guest", "name email phone isCouple")
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);
};

/**
 * Get a single order by ID.
 */
const getOrderById = async (orderId) => {
  const order = await Order.findById(orderId).populate("guest", "name email phone");
  if (!order) throw ApiError.notfound("Order not found");
  return order;
};

export {
  createOrder,
  getOrdersByTable,
  updateOrderStatus,
  settleTableOrders,
  getAllOrders,
  getOrderById,
};
