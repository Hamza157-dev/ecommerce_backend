import { createProductService, getAllProductService, getProductByIdService, updateProductService, deleteProductService, getMyProductsService } from '../services/product.services.js';

export async function getAllProduct(req, res, next){
    try {
        const result = await getAllProductService();
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}

export async function getProductById(req, res, next) {
    try {
        const result = await getProductByIdService(req.params.productId);
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}

export async function createProduct(req, res, next) {
    try {
        const result = await createProductService(req.body, req.user);
        res.status(201).send(result);
    } catch (error) {
        next(error);
    }
}

export async function updateProduct(req, res, next) {
    try {
        const result = await updateProductService(req.params.productId, req.body, req.user);
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}

export async function deleteProduct(req, res, next) {
    try {
        const result = await deleteProductService(req.params.productId, req.user);
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}

export async function getMyProducts(req, res, next){
    try {
        const result = await getMyProductsService(req.user._id);
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}