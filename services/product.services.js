import { Product, validateProduct } from '../models/product.model.js';
import { ServiceError } from '../utils/service.error.js';
import { productResponse, productListResponse } from '../utils/product.response.js';

export async function getAllProductService() {
    const products = await Product.find({ isActive: true })
        .sort({ createdAt: -1 })
        .lean();
    return productListResponse(products, 'Products fetched successfully');
}

export async function getProductByIdService(id) {
    const product = await Product.findById(id);
    if (!product) throw new ServiceError('Product not found', 404);
    if (!product.isActive) throw new ServiceError('Product not found', 404);
    return productResponse(product, 'Product fetched successfully');
}

export async function createProductService(data, requester) {
    if (!requester) throw new ServiceError('Unauthorized', 401);
    if (!['admin', 'service_provider'].includes(requester.role)) {
        throw new ServiceError('Forbidden', 403);
    }

    const payload = { ...data, owner: requester._id };
    const { error } = validateProduct(payload);
    if (error) throw new ServiceError(error.details[0].message, 400);

    const product = await Product.create(payload);
    return productResponse(product, 'Product created successfully');
}

export async function updateProductService(id, data, requester) {
    if (!requester) throw new ServiceError('Unauthorized', 401);
    if (!['admin', 'service_provider'].includes(requester.role)) {
        throw new ServiceError('Forbidden', 403);
    }

    const filter = { _id: id };
    if (requester.role === 'service_provider') {
        filter.owner = requester._id;
    }

    const allowed = {
        name: data.name,
        price: data.price,
        color: data.color,
        size: data.size,
        description: data.description,
        image: data.image,
        category: data.category,
        stock: data.stock,
        brand: data.brand,
        isActive: data.isActive,
        discount: data.discount,
        lowStockThreshold: data.lowStockThreshold,
    };
    const updateData = Object.fromEntries(
        Object.entries(allowed).filter(([, v]) => v !== undefined)
    );

    const product = await Product.findOneAndUpdate(filter, updateData, { new: true });
    if (!product) {
        throw new ServiceError('Product not found or not owned by you', 404);
    }
    return productResponse(product, 'Product updated successfully');
}

export async function deleteProductService(id, requester) {
    if (!requester) throw new ServiceError('Unauthorized', 401);
    if (!['admin', 'service_provider'].includes(requester.role)) {
        throw new ServiceError('Forbidden', 403);
    }

    const filter = { _id: id };
    if (requester.role === 'service_provider') {
        filter.owner = requester._id;
    }

    const product = await Product.findOneAndDelete(filter);
    if (!product) {
        throw new ServiceError('Product not found or not owned by you', 404);
    }
    return productResponse(null, 'Product deleted successfully');
}

export async function getMyProductsService(userId) {
    const products = await Product.find({ owner: userId }).sort({ createdAt: -1 });
    return productListResponse(products, 'My products fetched successfully');
}
