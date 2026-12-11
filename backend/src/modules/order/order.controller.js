import apiResponse from "../../common/utils/api-response.js";
import ApiError from "../../common/utils/api-error.js";
import * as orderService from "./order.service.js";

const parsePagination = (query) => {
  const rawLimit = Number.parseInt(query.limit, 10);
  const rawSkip = Number.parseInt(query.skip, 10);
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 200) : 100;
  const skip = Number.isFinite(rawSkip) ? Math.max(rawSkip, 0) : 0;
  return { limit, skip };
};

// POST /api/v1/orders — guest creates an order (always bound to req.guest's table & slug)
const createOrder = async (req, res) => {
  const { items, specialInstructions } = req.body;

  const order = await orderService.createOrder({
    tableNumber: req.guest.tableNumber,
    restaurantSlug: req.guest.restaurantSlug,
    guestId: req.guest._id,
    items,
    specialInstructions,
  });

  apiResponse.created(res, "Order placed successfully", order);
};

// GET /api/v1/orders/table/:tableNumber — guest views only their own table's orders
const getOrdersByTable = async (req, res) => {
  const requestedTable = String(req.params.tableNumber || "").trim();
  const guestTable = String(req.guest.tableNumber || "").trim();

  if (requestedTable !== guestTable) {
    throw ApiError.forbidden("You can only view orders for your own table");
  }

  const orders = await orderService.getOrdersByTable(
    guestTable,
    req.guest.restaurantSlug
  );
  apiResponse.ok(res, "Orders fetched", orders);
};

// POST /api/v1/orders/table/:tableNumber/settle — guest records bill settlement
const settleTableOrders = async (req, res) => {
  const requestedTable = String(req.params.tableNumber || "").trim();
  const guestTable = String(req.guest.tableNumber || "").trim();

  if (requestedTable !== guestTable) {
    throw ApiError.forbidden("You can only settle orders for your own table");
  }

  const { paymentMethod, tipAmount } = req.body;
  const result = await orderService.settleTableOrders({
    guestId: req.guest._id,
    tableNumber: guestTable,
    restaurantSlug: req.guest.restaurantSlug,
    paymentMethod,
    tipAmount,
  });

  apiResponse.ok(res, "Bill settled", result);
};

// GET /api/v1/orders — admin list with filters & clamped pagination
const getAllOrders = async (req, res) => {
  const { status, tableNumber, restaurantSlug } = req.query;
  const { limit, skip } = parsePagination(req.query);
  const orders = await orderService.getAllOrders({
    status,
    tableNumber,
    restaurantSlug,
    limit,
    skip,
  });
  apiResponse.ok(res, "Orders fetched", orders);
};

// PATCH /api/v1/orders/:orderId/status — admin updates status
const updateOrderStatus = async (req, res) => {
  const { orderId } = req.params;
  const { status } = req.body;
  const order = await orderService.updateOrderStatus(orderId, status);
  apiResponse.ok(res, "Order status updated", order);
};

// GET /api/v1/orders/:orderId — get a single order
const getOrderById = async (req, res) => {
  const order = await orderService.getOrderById(req.params.orderId);
  apiResponse.ok(res, "Order fetched", order);
};

export {
  createOrder,
  getOrdersByTable,
  settleTableOrders,
  getAllOrders,
  updateOrderStatus,
  getOrderById,
};
