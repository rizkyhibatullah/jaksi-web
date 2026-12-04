import { matchedData, validationResult } from 'express-validator';
import { validationError } from '../utils/httpError.js';

export function validate(req, res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    const details = result.array({ onlyFirstError: true }).map((error) => ({
      field: error.path,
      message: error.msg,
    }));
    return next(validationError(details));
  }

  req.validatedQuery = matchedData(req, { locations: ['query'], includeOptionals: true });
  req.validatedBody = matchedData(req, { locations: ['body'], includeOptionals: true });
  req.validatedParams = matchedData(req, { locations: ['params'], includeOptionals: true });
  return next();
}

export function queryValue(req, field, fallback = null) {
  const value = req.validatedQuery?.[field];
  return value === undefined ? fallback : value;
}

export function bodyValue(req, field, fallback = undefined) {
  const value = req.validatedBody?.[field];
  return value === undefined ? fallback : value;
}