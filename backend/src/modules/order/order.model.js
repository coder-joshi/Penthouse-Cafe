import mongoose from "mongoose";

const orderItemSchema = new mongoose.Schema(
  {
    menuItemId: { type: String, required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1, max: 50 },
    customizations: [
      {
        customizationId: String,
        label: String,
        value: String,
        extraPrice: { type: Number, default: 0, min: 0 },
      },
    ],
    specialInstructions: { type: String, default: "", maxlength: 300 },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    tableNumber: {
      type: String,
      required: [true, "Table number is required"],
      trim: true,
    },
    restaurantSlug: {
      type: String,
      required: [true, "Restaurant slug is required"],
      trim: true,
    },
    guest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Guest",
      required: true,
    },
    items: {
      type: [orderItemSchema],
      validate: {
        validator: (v) => v.length > 0,
        message: "Order must have at least one item",
      },
    },
    subtotal: { type: Number, required: true, min: 0 },
    tax: { type: Number, required: true, min: 0 },
    total: { type: Number, required: true, min: 0 },
    specialInstructions: { type: String, default: "", maxlength: 500 },
    status: {
      type: String,
      enum: ["received", "preparing", "ready", "served"],
      default: "received",
    },
    isSettled: { type: Boolean, default: false },
    paymentMethod: {
      type: String,
      enum: ["upi", "card", "cash", null],
      default: null,
    },
    tipAmount: { type: Number, default: 0, min: 0 },
    settledAt: { type: Date, default: null },
  },
  { timestamps: true }
);

orderSchema.index({ restaurantSlug: 1, tableNumber: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });

export default mongoose.model("Order", orderSchema);
