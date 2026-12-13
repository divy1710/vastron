import { Request, Response, NextFunction } from 'express';
import { GreyDeliveryService } from './grey-delivery.service';
import {
  createGreySodaSchema,
  updateGreySodaSchema,
  createGreyPartySchema,
  updateGreySodaStatusSchema,
} from './grey-delivery.validation';
import { ApiError } from '../../utils/ApiError';
import { UserRole } from '../user/user.model';
import { isValidId } from '../../utils/decimal';

export class GreyDeliveryController {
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

  static getParties = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = GreyDeliveryController.getFactoryId(req);
      const search = req.query['search'] as string | undefined;
      const parties = await GreyDeliveryService.getParties(factoryId, search);
      res.status(200).json({ success: true, data: parties });
    } catch (err) {
      next(err);
    }
  };

  static createParty = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = GreyDeliveryController.getFactoryId(req);
      const parsed = createGreyPartySchema.parse(req.body);
      const party = await GreyDeliveryService.createParty(factoryId, parsed, req.user?.id);
      res.status(201).json({
        success: true,
        data: party,
        message: 'Party created in Party Master successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  static getBrokers = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = GreyDeliveryController.getFactoryId(req);
      const brokers = await GreyDeliveryService.getBrokers(factoryId);
      res.status(200).json({ success: true, data: brokers });
    } catch (err) {
      next(err);
    }
  };

  static createSoda = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = GreyDeliveryController.getFactoryId(req);
      const parsed = createGreySodaSchema.parse(req.body);
      const soda = await GreyDeliveryService.createSoda(
        factoryId,
        parsed,
        req.user?.id,
        req.user?.name,
      );
      res.status(201).json({
        success: true,
        data: soda,
        message: 'Grey Delivery Soda record saved successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  static listSodas = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = GreyDeliveryController.getFactoryId(req);
      const result = await GreyDeliveryService.listSodas(factoryId, {
        search: req.query['search'] as string | undefined,
        startDate: req.query['startDate'] as string | undefined,
        endDate: req.query['endDate'] as string | undefined,
        billPartyId: req.query['billPartyId'] as string | undefined,
        deliveryToPartyId: req.query['deliveryToPartyId'] as string | undefined,
        brokerName: req.query['brokerName'] as string | undefined,
        deliveryStatus: req.query['deliveryStatus'] as 'PENDING' | 'PARTIAL' | 'DELIVERED' | undefined,
        sortBy: req.query['sortBy'] as 'sodaDate' | 'totalChallanAmount' | 'createdAt' | undefined,
        sortOrder: req.query['sortOrder'] as 'asc' | 'desc' | undefined,
        page: req.query['page'] ? Number(req.query['page']) : 1,
        limit: req.query['limit'] ? Number(req.query['limit']) : 25,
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

  static getSodaById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = GreyDeliveryController.getFactoryId(req);
      const soda = await GreyDeliveryService.getSodaById(factoryId, req.params['id'] as string);
      res.status(200).json({ success: true, data: soda });
    } catch (err) {
      next(err);
    }
  };

  static updateSoda = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = GreyDeliveryController.getFactoryId(req);
      const parsed = updateGreySodaSchema.parse(req.body);
      const soda = await GreyDeliveryService.updateSoda(
        factoryId,
        req.params['id'] as string,
        parsed,
        req.user?.id,
        req.user?.name,
      );
      res.status(200).json({
        success: true,
        data: soda,
        message: 'Grey Delivery Soda record updated successfully',
      });
    } catch (err) {
      next(err);
    }
  };

  static updateDeliveryStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = GreyDeliveryController.getFactoryId(req);
      const parsed = updateGreySodaStatusSchema.parse(req.body);
      const soda = await GreyDeliveryService.updateDeliveryStatus(
        factoryId,
        req.params['id'] as string,
        parsed.deliveryStatus,
        parsed.deliveredChallans,
        parsed.deliveredAmount,
        req.user?.id,
        req.user?.name,
      );
      res.status(200).json({
        success: true,
        data: soda,
        message: `Delivery status updated to ${parsed.deliveryStatus}`,
      });
    } catch (err) {
      next(err);
    }
  };

  static deleteSoda = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const factoryId = GreyDeliveryController.getFactoryId(req);
      await GreyDeliveryService.deleteSoda(factoryId, req.params['id'] as string);
      res.status(200).json({
        success: true,
        message: 'Grey Delivery Soda record deleted successfully',
      });
    } catch (err) {
      next(err);
    }
  };
}
