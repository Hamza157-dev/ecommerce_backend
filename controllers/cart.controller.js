import { addToCartService, updateCartItemService, removeItemFromCartService, checkoutCartToOrderService, getCartWithTotalsService } from '../services/cart.services.js';

export async function addToCart(req, res, next){
    try {
        const result = await addToCartService({ ...req.body, userId: req.user._id });
        res.status(201).send(result);
    } catch (error) {
        next(error);
    }
}

export async function updateCartItem(req, res, next){
    try {
        const result = await updateCartItemService({ ...req.body, userId: req.user._id, productId: req.params.productId });
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}

export async function removeItemFromCart(req, res, next){
    try {
        const result = await removeItemFromCartService({ userId: req.user._id, productId: req.params.productId });
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}

export async function checkoutCartToOrder(req, res, next){
    try {
        const result = await checkoutCartToOrderService({
            ...req.body,
            userId: req.user._id,
        });
        res.status(201).send(result);
    } catch (error) {
        next(error);
    }
}//TODO: Understand this

export async function getCart(req, res, next){
    try {
        const result = await getCartWithTotalsService(req.user._id);
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}