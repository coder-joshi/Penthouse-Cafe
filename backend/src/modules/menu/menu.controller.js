import Joi from "joi";
import apiResponse from "../../common/utils/api-response.js";
import ApiError from "../../common/utils/api-error.js";
import * as menuService from "./menu.service.js";

const customizationOptionSchema = Joi.object({
  id: Joi.string().trim().required(),
  label: Joi.string().trim().required(),
  extraPrice: Joi.number().min(0).default(0),
});

const customizationSchema = Joi.object({
  id: Joi.string().trim().required(),
  label: Joi.string().trim().required(),
  type: Joi.string().valid("radio", "checkbox").required(),
  options: Joi.array().items(customizationOptionSchema).default([]),
});

const createMenuSchema = Joi.object({
  name: Joi.string().trim().min(1).max(120).required(),
  description: Joi.string().trim().max(500).allow("").default(""),
  price: Joi.number().min(0).required(),
  category: Joi.string().trim().min(1).max(60).required(),
  isVeg: Joi.boolean().default(true),
  isFeatured: Joi.boolean().default(false),
  isAvailable: Joi.boolean().default(true),
  spiceLevel: Joi.number().valid(0, 1, 2, 3).default(0),
  image: Joi.string().trim().max(500).allow("").default(""),
  customizations: Joi.array().items(customizationSchema).default([]),
  tags: Joi.array().items(Joi.string().trim().max(40)).default([]),
  restaurantSlug: Joi.string().trim().min(1).max(80).default("penthouse-cafe"),
});

const updateMenuSchema = createMenuSchema.fork(
  ["name", "price", "category"],
  (schema) => schema.optional()
);

const getAllMenuItems = async (req, res) => {
  const { restaurantSlug, onlyAvailable } = req.query;
  const items = await menuService.getAllMenuItems(restaurantSlug || "penthouse-cafe", {
    onlyAvailable: onlyAvailable === "true",
  });
  apiResponse.ok(res, "Menu items fetched", items);
};

const getMenuItemById = async (req, res) => {
  const item = await menuService.getMenuItemById(req.params.id);
  apiResponse.ok(res, "Menu item fetched", item);
};

const createMenuItem = async (req, res) => {
  const { error, value } = createMenuSchema.validate(req.body, {
    abortEarly: false,
    stripUnknown: true,
  });
  if (error) {
    throw ApiError.badRequest(error.details.map((d) => d.message).join("; "));
  }
  const item = await menuService.createMenuItem(value);
  apiResponse.created(res, "Menu item created", item);
};

const updateMenuItem = async (req, res) => {
  const { error, value } = updateMenuSchema.validate(req.body, {
    abortEarly: false,
    stripUnknown: true,
  });
  if (error) {
    throw ApiError.badRequest(error.details.map((d) => d.message).join("; "));
  }
  const item = await menuService.updateMenuItem(req.params.id, value);
  apiResponse.ok(res, "Menu item updated", item);
};

const deleteMenuItem = async (req, res) => {
  await menuService.deleteMenuItem(req.params.id);
  apiResponse.ok(res, "Menu item deleted");
};

const toggleAvailability = async (req, res) => {
  const item = await menuService.toggleAvailability(req.params.id);
  apiResponse.ok(res, `Menu item ${item.isAvailable ? "enabled" : "disabled"}`, item);
};

export {
  getAllMenuItems,
  getMenuItemById,
  createMenuItem,
  updateMenuItem,
  deleteMenuItem,
  toggleAvailability,
};
