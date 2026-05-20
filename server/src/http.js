export class AppError extends Error {
  constructor(status, message, details = undefined) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function asyncHandler(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

export function badRequest(message, details) {
  return new AppError(400, message, details);
}

export function notFound(message = '资源不存在') {
  return new AppError(404, message);
}

export function forbidden(message = '无权访问该资源') {
  return new AppError(403, message);
}

export function conflict(message = '数据已被其他操作修改') {
  return new AppError(409, message);
}

export function parseId(value) {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw badRequest('无效的资源编号');
  }
  return id;
}

export function handleError(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  if (error.status) {
    return res.status(error.status).json({
      message: error.message,
      details: error.details
    });
  }

  if (error.name === 'ZodError') {
    return res.status(400).json({
      message: '请求参数不合法',
      details: error.issues
    });
  }

  if (error.code === '23505') {
    return res.status(409).json({ message: '数据已存在，请勿重复提交' });
  }

  if (error.code === '23503' || error.code === '23514') {
    return res.status(400).json({ message: '数据约束校验失败' });
  }

  console.error(error);
  return res.status(500).json({ message: '服务器内部错误' });
}

