import { getAdminStatsService } from '../services/admin.services.js';

export async function adminStats(req, res, next) {
    try {
        const result = await getAdminStatsService();
        res.status(200).send(result);
    } catch (error) {
        next(error);
    }
}