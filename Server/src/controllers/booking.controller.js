import {
  cancelCustomerBooking,
  createBookingRequest,
  getBookingDetailsForCustomer,
  listCustomerBookings,
  rescheduleCustomerBooking,
} from '../services/booking.service.js';
import { asyncHandler, sendResponse } from '../utils/http.js';

export const createBookingCtrl = asyncHandler(async (req, res) => {
  const idempotencyKey = req.headers['x-idempotency-key'] || req.body.idempotencyKey;
  const { booking, idempotentReplay } = await createBookingRequest(
    req.user,
    { ...req.body, idempotencyKey },
    req
  );
  return sendResponse(res, {
    statusCode: idempotentReplay ? 200 : 201,
    message: idempotentReplay ? 'Existing booking returned' : 'Booking request submitted & bed temporarily held',
    data: { booking, idempotentReplay },
  });
});

export const listMyBookingsCtrl = asyncHandler(async (req, res) => {
  const data = await listCustomerBookings(req.user._id, req.query);
  return sendResponse(res, { data });
});

export const getMyBookingCtrl = asyncHandler(async (req, res) => {
  const data = await getBookingDetailsForCustomer(req.user._id, req.params.bookingId);
  return sendResponse(res, { data });
});

export const rescheduleMyBookingCtrl = asyncHandler(async (req, res) => {
  const booking = await rescheduleCustomerBooking(
    req.user._id,
    req.params.bookingId,
    req.body.moveInDate
  );
  return sendResponse(res, { message: 'Booking move-in date updated', data: { booking } });
});

export const cancelMyBookingCtrl = asyncHandler(async (req, res) => {
  const booking = await cancelCustomerBooking(req.user._id, req.params.bookingId, req.body.reason);
  return sendResponse(res, { message: 'Booking cancelled and bed released', data: { booking } });
});
