import { Request, Response, NextFunction } from 'express';
import { TFOService } from './tfo.service';
import { ApiError } from '../../utils/ApiError';
import { UserRole } from '../user/user.model';
import { isValidId } from '../../utils/decimal';
import {
  createTFOPartySchema,
  updateTFOPartySchema,
  createTFODeliverySchema,
  updateTFODeliverySchema,
  createTFOReceiptSchema,
  updateTFOReceiptSchema,
  createTFOEmptyRollSchema,
  consumeFilledRollsSchema,
  returnEmptyRollsSchema,
  adjustRollsSchema,
  adjustDeliveryStockSchema,
  transactionCorrectionSchema,
  tfoQuerySchema,
} from './tfo.validation';

export class TFOController {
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

  // ─── Parties ────────────────────────────────────────────────────────────────
  static createParty = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = TFOController.getFactoryId(req);
      const parsed = createTFOPartySchema.parse(req.body);
      const party = await TFOService.createParty(factoryId, parsed, req.user?._id);
      res.status(201).json({
        success: true,
        data: party,
        message: 'TFO Party created successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  static getParties = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = TFOController.getFactoryId(req);
      const search = req.query['search'] as string | undefined;
      const activeOnly = req.query['activeOnly'] === 'true';
      const parties = await TFOService.getParties(factoryId, { search, activeOnly });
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
      const factoryId = TFOController.getFactoryId(req);
      const party = await TFOService.getPartyById(factoryId, req.params['id'] as string);
      if (!party) {
        throw ApiError.notFound('TFO Party not found');
      }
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
      const factoryId = TFOController.getFactoryId(req);
      const parsed = updateTFOPartySchema.parse(req.body);
      const party = await TFOService.updateParty(
        factoryId,
        req.params['id'] as string,
        parsed,
        req.user?._id,
      );
      res.status(200).json({
        success: true,
        data: party,
        message: 'TFO Party updated successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  static deleteParty = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = TFOController.getFactoryId(req);
      await TFOService.deleteParty(factoryId, req.params['id'] as string);
      res.status(200).json({
        success: true,
        message: 'TFO Party deleted successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  static getPartyHistory = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const factoryId = TFOController.getFactoryId(req);
      const history = await TFOService.getPartyHistory(factoryId, req.params['id'] as string);
      res.status(200).json({
        success: true,
        data: history,
      });
    } catch (err) {
      next(err);
    }
  };

  // ─── Deliveries ─────────────────────────────────────────────────────────────
  static createDelivery = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = TFOController.getFactoryId(req);
      const parsed = createTFODeliverySchema.parse(req.body);
      const delivery = await TFOService.createDelivery(
        factoryId,
        parsed,
        req.user?._id,
        req.user?.name,
      );
      res.status(201).json({
        success: true,
        data: delivery,
        message: 'Yarn delivery recorded successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  static getDeliveries = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = TFOController.getFactoryId(req);
      const query = tfoQuerySchema.parse(req.query);
      const result = await TFOService.getDeliveries(factoryId, query);
      res.status(200).json({
        success: true,
        data: result.items,
        pagination: result.pagination,
      });
    } catch (err) {
      next(err);
    }
  };

  static getDeliveryById = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const factoryId = TFOController.getFactoryId(req);
      const delivery = await TFOService.getDeliveryById(factoryId, req.params['id'] as string);
      res.status(200).json({
        success: true,
        data: delivery,
      });
    } catch (err) {
      next(err);
    }
  };

  static updateDelivery = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = TFOController.getFactoryId(req);
      const parsed = updateTFODeliverySchema.parse(req.body);
      const delivery = await TFOService.updateDelivery(
        factoryId,
        req.params['id'] as string,
        parsed,
        req.user?._id,
        req.user?.name,
      );
      res.status(200).json({
        success: true,
        data: delivery,
        message: 'Delivery updated successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  static deleteDelivery = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = TFOController.getFactoryId(req);
      const parsed = transactionCorrectionSchema.parse(req.body);
      await TFOService.deleteDelivery(
        factoryId,
        req.params['id'] as string,
        parsed.reason,
        req.user?._id,
        req.user?.name,
      );
      res.status(200).json({
        success: true,
        message: 'Delivery deleted successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  // ─── Receipts ───────────────────────────────────────────────────────────────
  static createReceipt = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = TFOController.getFactoryId(req);
      const parsed = createTFOReceiptSchema.parse(req.body);
      const receipt = await TFOService.createReceipt(
        factoryId,
        parsed,
        req.user?._id,
        req.user?.name,
      );
      res.status(201).json({
        success: true,
        data: receipt,
        message: 'Finished material receipt recorded successfully',
      });
    } catch (err: any) {
      if (err.code === 'OVER_DELIVERY_WARNING') {
        res.status(400).json({
          success: false,
          code: 'OVER_DELIVERY_WARNING',
          message: err.message,
          details: err.details,
        });
        return;
      }
      next(err);
    }
  };

  static getReceipts = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = TFOController.getFactoryId(req);
      const query = tfoQuerySchema.parse(req.query);
      const result = await TFOService.getReceipts(factoryId, query);
      res.status(200).json({
        success: true,
        data: result.items,
        pagination: result.pagination,
      });
    } catch (err) {
      next(err);
    }
  };

  static getReceiptById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = TFOController.getFactoryId(req);
      const receipt = await TFOService.getReceiptById(factoryId, req.params['id'] as string);
      res.status(200).json({
        success: true,
        data: receipt,
      });
    } catch (err) {
      next(err);
    }
  };

  static updateReceipt = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = TFOController.getFactoryId(req);
      const parsed = updateTFOReceiptSchema.parse(req.body);
      const receipt = await TFOService.updateReceipt(
        factoryId,
        req.params['id'] as string,
        parsed,
        req.user?._id,
        req.user?.name,
      );
      res.status(200).json({
        success: true,
        data: receipt,
        message: 'Material receipt updated successfully',
      });
    } catch (err: any) {
      if (err.code === 'OVER_DELIVERY_WARNING') {
        res.status(400).json({
          success: false,
          code: 'OVER_DELIVERY_WARNING',
          message: err.message,
          details: err.details,
        });
        return;
      }
      next(err);
    }
  };

  static deleteReceipt = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = TFOController.getFactoryId(req);
      const parsed = transactionCorrectionSchema.parse(req.body);
      await TFOService.deleteReceipt(
        factoryId,
        req.params['id'] as string,
        parsed.reason,
        req.user?._id,
        req.user?.name,
      );
      res.status(200).json({
        success: true,
        message: 'Receipt deleted successfully and balances reverted',
      });
    } catch (err) {
      next(err);
    }
  };

  // ─── Roll Management Actions ───────────────────────────────────────────────
  static consumeRolls = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = TFOController.getFactoryId(req);
      const parsed = consumeFilledRollsSchema.parse(req.body);
      const txn = await TFOService.consumeFilledRolls(
        factoryId,
        parsed,
        req.user?._id,
        req.user?.name,
      );
      res.status(201).json({
        success: true,
        data: txn,
        message: `Successfully consumed ${parsed.quantity} filled rolls`,
      });
    } catch (err) {
      next(err);
    }
  };

  static returnRolls = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = TFOController.getFactoryId(req);
      const parsed = returnEmptyRollsSchema.parse(req.body);
      const txn = await TFOService.returnEmptyRolls(
        factoryId,
        parsed,
        req.user?._id,
        req.user?.name,
      );
      res.status(201).json({
        success: true,
        data: txn,
        message: `Successfully recorded return of ${parsed.quantity} empty rolls`,
      });
    } catch (err) {
      next(err);
    }
  };

  static adjustRolls = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = TFOController.getFactoryId(req);
      const parsed = adjustRollsSchema.parse(req.body);
      const txn = await TFOService.adjustRolls(
        factoryId,
        parsed,
        req.user?._id,
        req.user?.name,
      );
      res.status(201).json({
        success: true,
        data: txn,
        message: `Successfully adjusted ${parsed.quantity} ${parsed.rollType} rolls`,
      });
    } catch (err) {
      next(err);
    }
  };

  static getPartyRollBalance = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const factoryId = TFOController.getFactoryId(req);
      const partyId = req.params['partyId'] as string;
      const balance = await TFOService.getPartyRollBalance(factoryId, partyId);
      res.status(200).json({
        success: true,
        data: balance,
      });
    } catch (err) {
      next(err);
    }
  };

  // ─── Empty Rolls (Generic / Backwards Compatible) ───────────────────────────
  static createEmptyRoll = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const factoryId = TFOController.getFactoryId(req);
      const parsed = createTFOEmptyRollSchema.parse(req.body);
      const txn = await TFOService.createEmptyRollTransaction(
        factoryId,
        parsed,
        req.user?._id,
        req.user?.name,
      );
      res.status(201).json({
        success: true,
        data: txn,
        message: 'Roll transaction recorded successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  static getEmptyRolls = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = TFOController.getFactoryId(req);
      const result = await TFOService.getEmptyRollTransactions(factoryId, {
        partyId: req.query['partyId'] as string,
        startDate: req.query['startDate'] as string,
        endDate: req.query['endDate'] as string,
        type: req.query['type'] as string,
        page: req.query['page'] ? Number(req.query['page']) : 1,
        limit: req.query['limit'] ? Number(req.query['limit']) : 50,
      });
      res.status(200).json({
        success: true,
        data: result.items,
        pagination: result.pagination,
      });
    } catch (err) {
      next(err);
    }
  };

  static deleteEmptyRoll = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const factoryId = TFOController.getFactoryId(req);
      const parsed = transactionCorrectionSchema.parse(req.body);
      await TFOService.deleteEmptyRollTransaction(
        factoryId,
        req.params['id'] as string,
        parsed.reason,
        req.user?._id,
        req.user?.name,
      );
      res.status(200).json({
        success: true,
        message: 'Empty roll transaction deleted successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  // ─── Dashboard & Balances ───────────────────────────────────────────────────
  static getDashboard = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = TFOController.getFactoryId(req);
      const stats = await TFOService.getDashboardStats(factoryId, {
        partyId: req.query['partyId'] as string,
        startDate: req.query['startDate'] as string,
        endDate: req.query['endDate'] as string,
      });
      res.status(200).json({
        success: true,
        data: stats,
      });
    } catch (err) {
      next(err);
    }
  };

  static getBalances = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = TFOController.getFactoryId(req);
      const balances = await TFOService.getStockBalances(
        factoryId,
        req.query['partyId'] as string,
      );
      res.status(200).json({
        success: true,
        data: balances,
      });
    } catch (err) {
      next(err);
    }
  };

  static adjustDeliveryStock = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const factoryId = TFOController.getFactoryId(req);
      const parsed = adjustDeliveryStockSchema.parse(req.body);
      const updatedDelivery = await TFOService.adjustDeliveryStock(
        factoryId,
        parsed,
        req.user?._id,
        req.user?.name,
      );
      res.status(200).json({
        success: true,
        data: updatedDelivery,
        message: 'TFO delivered yarn stock adjusted successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  static getAuditLogs = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = TFOController.getFactoryId(req);
      const logs = await TFOService.getAuditLogs(factoryId, {
        entityType: req.query['entityType'] as string,
        entityId: req.query['entityId'] as string,
        limit: req.query['limit'] ? Number(req.query['limit']) : 100,
      });
      res.status(200).json({
        success: true,
        data: logs,
      });
    } catch (err) {
      next(err);
    }
  };
}

