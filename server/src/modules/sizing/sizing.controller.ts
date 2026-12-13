import { Request, Response, NextFunction } from 'express';
import { sizingService } from './sizing.service';
import { ApiError } from '../../utils/ApiError';
import { UserRole } from '../user/user.model';
import { isValidId } from '../../utils/decimal';
import {
  createSizingPartySchema,
  updateSizingPartySchema,
  createSizingOrderSchema,
  updateSizingOrderSchema,
  createSizingPipePickupSchema,
  updateSizingPipePickupSchema,
  createSizingDeliverySchema,
  updateSizingDeliverySchema,
} from './sizing.validation';

export class SizingController {
  private static getFactoryId(req: Request): string {
    if (
      req.user?.role === UserRole.SUPER_ADMIN &&
      (req.query['factoryId'] || req.headers['x-factory-id'])
    ) {
      const fid = String(req.query['factoryId'] || req.headers['x-factory-id']);
      if (isValidId(fid)) return fid;
    }
    if (req.user?.factoryId) {
      return req.user.factoryId;
    }
    throw ApiError.badRequest('Factory context is required');
  }

  private static getUserId(req: Request): string {
    if (req.user?.id) {
      return req.user.id;
    }
    throw ApiError.unauthorized('User context is required');
  }

  // ─── Parties ────────────────────────────────────────────────────────────────
  static createParty = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = SizingController.getFactoryId(req);
      const userId = SizingController.getUserId(req);
      const parsed = createSizingPartySchema.parse(req.body);
      const party = await sizingService.createParty(factoryId, userId, parsed);
      res.status(201).json({
        success: true,
        data: party,
        message: 'Sizing party created successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  static getParties = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = SizingController.getFactoryId(req);
      const parties = await sizingService.getParties(factoryId, req.query as any);
      res.status(200).json({
        success: true,
        data: parties,
      });
    } catch (err) {
      next(err);
    }
  };

  static getPartyById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = SizingController.getFactoryId(req);
      const partyId = String(req.params.id);
      const party = await sizingService.getPartyById(factoryId, partyId);
      res.status(200).json({
        success: true,
        data: party,
      });
    } catch (err) {
      next(err);
    }
  };

  static updateParty = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = SizingController.getFactoryId(req);
      const userId = SizingController.getUserId(req);
      const partyId = String(req.params.id);
      const parsed = updateSizingPartySchema.parse(req.body);
      const party = await sizingService.updateParty(factoryId, userId, partyId, parsed);
      res.status(200).json({
        success: true,
        data: party,
        message: 'Sizing party updated successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  static deleteParty = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = SizingController.getFactoryId(req);
      const partyId = String(req.params.id);
      const result = await sizingService.deleteParty(factoryId, partyId);
      res.status(200).json({
        success: true,
        data: result,
        message: result.deactivated
          ? 'Party has existing transaction history, so it was set to Inactive instead of permanent deletion'
          : 'Party deleted successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  // ─── Orders ─────────────────────────────────────────────────────────────────
  static getNextOrderNumber = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = SizingController.getFactoryId(req);
      const orderNumber = await sizingService.generateOrderNumber(factoryId);
      res.status(200).json({
        success: true,
        data: { orderNumber },
      });
    } catch (err) {
      next(err);
    }
  };

  static createOrder = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = SizingController.getFactoryId(req);
      const userId = SizingController.getUserId(req);
      const parsed = createSizingOrderSchema.parse(req.body);
      const order = await sizingService.createOrder(factoryId, userId, parsed);
      res.status(201).json({
        success: true,
        data: order,
        message: 'Sizing order created successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  static getOrders = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = SizingController.getFactoryId(req);
      const orders = await sizingService.getOrders(factoryId, req.query as any);
      res.status(200).json({
        success: true,
        data: orders,
      });
    } catch (err) {
      next(err);
    }
  };

  static getOrderById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = SizingController.getFactoryId(req);
      const orderId = String(req.params.id);
      const order = await sizingService.getOrderById(factoryId, orderId);
      res.status(200).json({
        success: true,
        data: order,
      });
    } catch (err) {
      next(err);
    }
  };

  static updateOrder = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = SizingController.getFactoryId(req);
      const userId = SizingController.getUserId(req);
      const orderId = String(req.params.id);
      const parsed = updateSizingOrderSchema.parse(req.body);
      const order = await sizingService.updateOrder(factoryId, userId, orderId, parsed);
      res.status(200).json({
        success: true,
        data: order,
        message: 'Sizing order updated successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  static getOutstandingPipes = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = SizingController.getFactoryId(req);
      const orderId = String(req.params.id);
      const result = await sizingService.getOutstandingPipesForOrder(factoryId, orderId);
      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (err) {
      next(err);
    }
  };

  // ─── Pipe Pickups ───────────────────────────────────────────────────────────
  static createPickup = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = SizingController.getFactoryId(req);
      const userId = SizingController.getUserId(req);
      const parsed = createSizingPipePickupSchema.parse(req.body);
      const pickup = await sizingService.createPickup(factoryId, userId, parsed);
      res.status(201).json({
        success: true,
        data: pickup,
        message: 'Empty pipe pickup recorded successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  static getPickups = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = SizingController.getFactoryId(req);
      const pickups = await sizingService.getPickups(factoryId, req.query as any);
      res.status(200).json({
        success: true,
        data: pickups,
      });
    } catch (err) {
      next(err);
    }
  };

  static updatePickup = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = SizingController.getFactoryId(req);
      const userId = SizingController.getUserId(req);
      const pickupId = String(req.params.id);
      const parsed = updateSizingPipePickupSchema.parse(req.body);
      const pickup = await sizingService.updatePickup(factoryId, userId, pickupId, parsed);
      res.status(200).json({
        success: true,
        data: pickup,
        message: 'Empty pipe pickup updated successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  // ─── Sized Beam Deliveries ──────────────────────────────────────────────────
  static createDelivery = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = SizingController.getFactoryId(req);
      const userId = SizingController.getUserId(req);
      const parsed = createSizingDeliverySchema.parse(req.body);
      const delivery = await sizingService.createDelivery(factoryId, userId, parsed);
      res.status(201).json({
        success: true,
        data: delivery,
        message: 'Sized beam delivery recorded successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  static updateDelivery = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = SizingController.getFactoryId(req);
      const userId = SizingController.getUserId(req);
      const deliveryId = String(req.params.id);
      const parsed = updateSizingDeliverySchema.parse(req.body);
      const delivery = await sizingService.updateDelivery(factoryId, userId, deliveryId, parsed);
      res.status(200).json({
        success: true,
        data: delivery,
        message: 'Sized beam delivery updated successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  static getDeliveries = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = SizingController.getFactoryId(req);
      const deliveries = await sizingService.getDeliveries(factoryId, req.query as any);
      res.status(200).json({
        success: true,
        data: deliveries,
      });
    } catch (err) {
      next(err);
    }
  };

  // ─── Pipe Movement Ledger & Balances ────────────────────────────────────────
  static getPipeMovements = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = SizingController.getFactoryId(req);
      const movements = await sizingService.getPipeMovements(factoryId, req.query as any);
      res.status(200).json({
        success: true,
        data: movements,
      });
    } catch (err) {
      next(err);
    }
  };

  static getPipeStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = SizingController.getFactoryId(req);
      const pipeNumber = String(req.params.pipeNumber);
      const status = await sizingService.getPipeStatus(factoryId, pipeNumber);
      res.status(200).json({
        success: true,
        data: status,
      });
    } catch (err) {
      next(err);
    }
  };

  static getActivePipesSummary = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = SizingController.getFactoryId(req);
      const partyId = req.query['partyId'] ? String(req.query['partyId']).trim() : undefined;
      const summary = await sizingService.getActivePipesSummary(factoryId, partyId);
      res.status(200).json({
        success: true,
        data: summary,
      });
    } catch (err) {
      next(err);
    }
  };

  // ─── Dashboard ──────────────────────────────────────────────────────────────
  static getDashboardSummary = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = SizingController.getFactoryId(req);
      const partyId = req.query['partyId'] ? String(req.query['partyId']).trim() : undefined;
      const summary = await sizingService.getDashboardSummary(factoryId, partyId);
      res.status(200).json({
        success: true,
        data: summary,
      });
    } catch (err) {
      next(err);
    }
  };
}
