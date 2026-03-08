import { getAllOrdersService, getOrderByIdService, updateOrderService, deleteOrderService, createOrderService, getMyOrdersService, getProviderOrdersService, cancelMyOrderService } from '../services/order.services.js';
import { getOrderInvoicePdfService } from '../services/external_services/invoice.service.js';

export async function getMyOrders(req, res, next) {
    try {
        const result = await getMyOrdersService(req.user._id);
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}

export async function getOrderById(req, res, next) {
    try {
        const result = await getOrderByIdService(req.params.orderId, req.user);
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}

export async function getOrderInvoice(req, res, next) {
    try {
        const pdfBuffer = await getOrderInvoicePdfService(req.params.orderId, req.user._id);
        const filename = `invoice-${req.params.orderId}.pdf`;
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        res.status(200).send(pdfBuffer);
    } catch (error) {
        next(error);
    }
}

export async function cancelMyOrder(req, res, next) {
    try {
        const result = await cancelMyOrderService(req.params.orderId, req.user._id);
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}

export async function updateOrder(req, res, next) {
    try {
        const result = await updateOrderService(req.params.orderId, req.body);
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}

export async function createOrder(req, res, next) {
    try {
        const result = await createOrderService(req.body);
        res.status(201).send(result);
    } catch (error) {
        next(error);
    }
}

export async function getProviderOrders(req, res, next) {
    try {
        const result = await getProviderOrdersService(req.user._id);
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}

export async function getAllOrders(req, res, next) {
    try {
        const result = await getAllOrdersService();
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}

export async function deleteOrder(req, res, next) {
    try {
        const result = await deleteOrderService(req.params.orderId);
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}