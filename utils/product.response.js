export function productResponse(product, message) {
    if (!product && message) return message;
    const doc = product.toObject ? product.toObject() : product;
    const { __v, ...rest } = doc;
    return {
        id: rest._id,
        name: rest.name,
        price: rest.price,
        color: rest.color,
        size: rest.size,
        description: rest.description,
        image: rest.image,
        category: rest.category,
        stock: rest.stock,
        brand: rest.brand,
        rating: rest.rating,
        salesCount: rest.salesCount,
        favoriteCount: rest.favoriteCount,
        discount: rest.discount,
        owner: rest.owner,
        isActive: rest.isActive,
        lowStockThreshold: rest.lowStockThreshold,
        message : message,
    };
}

export function productListResponse(products, message) {
    if (!Array.isArray(products) && message) return message;
    const items = products.map((p) => productResponse(p, message));
    return items;
}
