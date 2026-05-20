import { forbidden } from './http.js';
import { verifyToken } from './auth.js';

export function authRequired(req, res, next) {
  const header = req.get('authorization') ?? '';
  const [, token] = header.match(/^Bearer\s+(.+)$/i) ?? [];

  if (!token) {
    return res.status(401).json({ message: '请先登录' });
  }

  try {
    req.user = verifyToken(token);
    return next();
  } catch {
    return res.status(401).json({ message: '登录已过期，请重新登录' });
  }
}

export function requireRole(role) {
  return (req, res, next) => {
    if (req.user?.role !== role) {
      return next(forbidden('当前身份无权执行该操作'));
    }
    return next();
  };
}

export async function writeAudit(client, req, action, targetType, targetId, detail = {}) {
  await client.query(
    `INSERT INTO audit_logs (actor_type, actor_id, action, target_type, target_id, detail, ip_address)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb, NULLIF($7, '')::inet)`,
    [
      req.user?.role ?? 'system',
      req.user?.id ?? null,
      action,
      targetType,
      targetId ?? null,
      JSON.stringify(detail),
      req.ip ?? ''
    ]
  );
}

