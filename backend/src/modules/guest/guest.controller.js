import Joi from "joi";
import apiResponse from "../../common/utils/api-response.js";
import ApiError from "../../common/utils/api-error.js";
import * as guestService from "./guest.service.js";

const registerGuestSchema = Joi.object({
  name: Joi.string().trim().min(2).max(80).required(),
  email: Joi.string().trim().email().lowercase().required(),
  phone: Joi.string().trim().min(7).max(20).required(),
  tableNumber: Joi.string().trim().min(1).max(20).required(),
  restaurantSlug: Joi.string().trim().min(1).max(80).required(),
  isCouple: Joi.boolean().default(false),
  partnerName: Joi.when("isCouple", {
    is: true,
    then: Joi.string().trim().min(2).max(80).required(),
    otherwise: Joi.string().trim().allow("", null).optional(),
  }),
  partnerEmail: Joi.when("isCouple", {
    is: true,
    then: Joi.string().trim().email().lowercase().required(),
    otherwise: Joi.string().trim().allow("", null).optional(),
  }),
  partnerPhone: Joi.when("isCouple", {
    is: true,
    then: Joi.string().trim().min(7).max(20).required(),
    otherwise: Joi.string().trim().allow("", null).optional(),
  }),
});

const registerGuest = async (req, res) => {
  const { error, value } = registerGuestSchema.validate(req.body, {
    abortEarly: false,
    stripUnknown: true,
  });
  if (error) {
    throw ApiError.badRequest(error.details.map((d) => d.message).join("; "));
  }

  const result = await guestService.registerGuest(value);
  apiResponse.created(res, "Guest registered successfully", result);
};

const getAllGuests = async (req, res) => {
  const { restaurantSlug } = req.query;
  const rawLimit = Number.parseInt(req.query.limit, 10);
  const rawSkip = Number.parseInt(req.query.skip, 10);
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 200) : 100;
  const skip = Number.isFinite(rawSkip) ? Math.max(rawSkip, 0) : 0;

  const guests = await guestService.getAllGuests({
    restaurantSlug,
    limit,
    skip,
  });
  apiResponse.ok(res, "Guests fetched", guests);
};

export { registerGuest, getAllGuests };
