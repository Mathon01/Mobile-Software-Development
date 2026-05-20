import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import morgan from 'morgan';
import { z } from 'zod';
import { createToken, hashPassword, verifyPassword } from './auth.js';
import { pool, query, withTransaction } from './db.js';
import { asyncHandler, badRequest, conflict, forbidden, handleError, notFound, parseId } from './http.js';
import { authRequired, requireRole, writeAudit } from './middleware.js';

dotenv.config();

const accountSchema = z.string().trim().min(3).max(50);
const passwordSchema = z.string().min(6).max(100);
const phoneSchema = z.string().trim().min(6).max(20);
const optionalUrlSchema = z.string().trim().url().max(500).optional().or(z.literal(''));
const imagesSchema = z.array(z.string().trim().url().max(500)).max(6).optional();

const ownerRegisterSchema = z.object({
  account: accountSchema,
  password: passwordSchema,
  phone: phoneSchema,
  address: z.string().trim().min(2).max(255),
  avatar_url: optionalUrlSchema
});

const loginSchema = z.object({
  account: accountSchema,
  password: passwordSchema
});

const profileOwnerSchema = z.object({
  phone: phoneSchema,
  address: z.string().trim().min(2).max(255),
  avatar_url: optionalUrlSchema
});

const profileStaffSchema = z.object({
  phone: phoneSchema,
  duty_type: z.string().trim().min(2).max(50),
  avatar_url: optionalUrlSchema
});

const passwordUpdateSchema = z.object({
  old_password: passwordSchema,
  new_password: passwordSchema
});

const repairCreateSchema = z.object({
  order_type: z.enum(['报修', '报失']),
  category: z.string().trim().min(2).max(50),
  description: z.string().trim().min(4).max(1000),
  address: z.string().trim().min(2).max(255),
  image_urls: imagesSchema
});

const feedbackCreateSchema = z.object({
  category: z.string().trim().min(2).max(50),
  content: z.string().trim().min(4).max(1000),
  image_urls: imagesSchema
});

const repairUpdateSchema = z.object({
  status: z.enum(['待受理', '处理中', '已完成', '已取消']),
  handling_note: z.string().trim().max(1000).optional().or(z.literal('')),
  version: z.number().int().min(0)
});

const feedbackUpdateSchema = z.object({
  status: z.enum(['待处理', '处理中', '已处理', '已关闭']),
  handling_note: z.string().trim().max(1000).optional().or(z.literal('')),
  version: z.number().int().min(0)
});

const evaluationSchema = z.object({
  target_type: z.enum(['repair', 'feedback']),
  target_id: z.coerce.number().int().positive(),
  score: z.number().int().min(1).max(5),
  content: z.string().trim().max(500).optional().or(z.literal(''))
});

const lostFoundSchema = z.object({
  title: z.string().trim().min(2).max(100),
  description: z.string().trim().min(4).max(1000),
  image_url: optionalUrlSchema,
  found_place: z.string().trim().min(2).max(255),
  contact_phone: phoneSchema,
  status: z.enum(['待认领', '已认领', '已下架']).optional()
});

const noticeSchema = z.object({
  title: z.string().trim().min(2).max(150),
  type: z.string().trim().min(2).max(50),
  content: z.string().trim().min(4).max(2000),
  status: z.enum(['已发布', '已撤回']).optional()
});

function publicOwner(row) {
  return {
    id: row.id,
    role: 'owner',
    account: row.account,
    phone: row.phone,
    address: row.address,
    avatar_url: row.avatar_url
  };
}

function publicStaff(row) {
  return {
    id: row.id,
    role: 'staff',
    username: row.username,
    phone: row.phone,
    duty_type: row.duty_type,
    avatar_url: row.avatar_url
  };
}

function authPayload(user) {
  return {
    token: createToken(user),
    user
  };
}

async function findAuthUser(role, id) {
  if (role === 'owner') {
    const result = await query('SELECT * FROM owners WHERE id = $1', [id]);
    return result.rows[0] ? publicOwner(result.rows[0]) : null;
  }

  if (role === 'staff') {
    const result = await query('SELECT * FROM staff WHERE id = $1', [id]);
    return result.rows[0] ? publicStaff(result.rows[0]) : null;
  }

  return null;
}

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: process.env.CLIENT_ORIGIN?.split(',') ?? true, credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.use(morgan('dev'));

  const authLimiter = rateLimit({
    windowMs: 60_000,
    limit: 30,
    standardHeaders: true,
    legacyHeaders: false
  });

  app.get('/api/health', asyncHandler(async (req, res) => {
    await query('SELECT 1');
    res.json({ ok: true, service: 'pocket-property-api' });
  }));

  app.post('/api/auth/owner/register', authLimiter, asyncHandler(async (req, res) => {
    const data = ownerRegisterSchema.parse(req.body);
    const passwordHash = await hashPassword(data.password);
    const result = await query(
      `INSERT INTO owners (account, password_hash, phone, address, avatar_url)
       VALUES ($1, $2, $3, $4, NULLIF($5, ''))
       RETURNING *`,
      [data.account, passwordHash, data.phone, data.address, data.avatar_url ?? '']
    );
    const user = publicOwner(result.rows[0]);
    res.status(201).json(authPayload(user));
  }));

  app.post('/api/auth/owner/login', authLimiter, asyncHandler(async (req, res) => {
    const data = loginSchema.parse(req.body);
    const result = await query('SELECT * FROM owners WHERE account = $1', [data.account]);
    const owner = result.rows[0];
    if (!owner || !(await verifyPassword(data.password, owner.password_hash))) {
      throw forbidden('账号或密码错误');
    }
    res.json(authPayload(publicOwner(owner)));
  }));

  app.post('/api/auth/staff/login', authLimiter, asyncHandler(async (req, res) => {
    const data = loginSchema.parse(req.body);
    const result = await query('SELECT * FROM staff WHERE username = $1', [data.account]);
    const staff = result.rows[0];
    if (!staff || !(await verifyPassword(data.password, staff.password_hash))) {
      throw forbidden('用户名或密码错误');
    }
    res.json(authPayload(publicStaff(staff)));
  }));

  app.post('/api/auth/logout', authRequired, (req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/auth/me', authRequired, asyncHandler(async (req, res) => {
    const user = await findAuthUser(req.user.role, req.user.id);
    if (!user) throw notFound('登录用户不存在');
    res.json({ user });
  }));

  app.put('/api/auth/password', authRequired, asyncHandler(async (req, res) => {
    const data = passwordUpdateSchema.parse(req.body);
    const table = req.user.role === 'owner' ? 'owners' : 'staff';
    const result = await query(`SELECT id, password_hash FROM ${table} WHERE id = $1`, [req.user.id]);
    const user = result.rows[0];
    if (!user || !(await verifyPassword(data.old_password, user.password_hash))) {
      throw forbidden('原密码错误');
    }

    await query(`UPDATE ${table} SET password_hash = $1 WHERE id = $2`, [
      await hashPassword(data.new_password),
      req.user.id
    ]);
    res.json({ ok: true });
  }));

  app.get('/api/owner/profile', authRequired, requireRole('owner'), asyncHandler(async (req, res) => {
    const result = await query('SELECT * FROM owners WHERE id = $1', [req.user.id]);
    if (!result.rows[0]) throw notFound('业主不存在');
    res.json(publicOwner(result.rows[0]));
  }));

  app.put('/api/owner/profile', authRequired, requireRole('owner'), asyncHandler(async (req, res) => {
    const data = profileOwnerSchema.parse(req.body);
    const result = await query(
      `UPDATE owners
       SET phone = $1, address = $2, avatar_url = NULLIF($3, '')
       WHERE id = $4
       RETURNING *`,
      [data.phone, data.address, data.avatar_url ?? '', req.user.id]
    );
    res.json(publicOwner(result.rows[0]));
  }));

  app.post('/api/owner/repairs', authRequired, requireRole('owner'), asyncHandler(async (req, res) => {
    const data = repairCreateSchema.parse(req.body);
    const result = await withTransaction(async (client) => {
      const inserted = await client.query(
        `INSERT INTO repair_orders (owner_id, order_type, category, description, address, image_urls)
         VALUES ($1, $2, $3, $4, $5, $6::jsonb)
         RETURNING *`,
        [
          req.user.id,
          data.order_type,
          data.category,
          data.description,
          data.address,
          JSON.stringify(data.image_urls ?? [])
        ]
      );
      await writeAudit(client, req, 'repair_create', 'repair_order', inserted.rows[0].id, {
        category: data.category,
        order_type: data.order_type
      });
      return inserted.rows[0];
    });
    res.status(201).json(result);
  }));

  app.get('/api/owner/repairs', authRequired, requireRole('owner'), asyncHandler(async (req, res) => {
    const result = await query(
      `SELECT r.*,
              s.username AS staff_name,
              EXISTS (
                SELECT 1 FROM evaluations e
                WHERE e.target_type = 'repair' AND e.target_id = r.id AND e.owner_id = $1
              ) AS evaluated
       FROM repair_orders r
       LEFT JOIN staff s ON s.id = r.staff_id
       WHERE r.owner_id = $1
       ORDER BY r.created_at DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  }));

  app.get('/api/owner/repairs/:id', authRequired, requireRole('owner'), asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const result = await query(
      `SELECT r.*, s.username AS staff_name
       FROM repair_orders r
       LEFT JOIN staff s ON s.id = r.staff_id
       WHERE r.id = $1 AND r.owner_id = $2`,
      [id, req.user.id]
    );
    if (!result.rows[0]) throw notFound('报修记录不存在');
    res.json(result.rows[0]);
  }));

  app.post('/api/owner/feedbacks', authRequired, requireRole('owner'), asyncHandler(async (req, res) => {
    const data = feedbackCreateSchema.parse(req.body);
    const result = await withTransaction(async (client) => {
      const inserted = await client.query(
        `INSERT INTO feedbacks (owner_id, category, content, image_urls)
         VALUES ($1, $2, $3, $4::jsonb)
         RETURNING *`,
        [req.user.id, data.category, data.content, JSON.stringify(data.image_urls ?? [])]
      );
      await writeAudit(client, req, 'feedback_create', 'feedback', inserted.rows[0].id, {
        category: data.category
      });
      return inserted.rows[0];
    });
    res.status(201).json(result);
  }));

  app.get('/api/owner/feedbacks', authRequired, requireRole('owner'), asyncHandler(async (req, res) => {
    const result = await query(
      `SELECT f.*,
              s.username AS staff_name,
              EXISTS (
                SELECT 1 FROM evaluations e
                WHERE e.target_type = 'feedback' AND e.target_id = f.id AND e.owner_id = $1
              ) AS evaluated
       FROM feedbacks f
       LEFT JOIN staff s ON s.id = f.staff_id
       WHERE f.owner_id = $1
       ORDER BY f.created_at DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  }));

  app.post('/api/owner/evaluations', authRequired, requireRole('owner'), asyncHandler(async (req, res) => {
    const data = evaluationSchema.parse(req.body);
    const result = await withTransaction(async (client) => {
      const table = data.target_type === 'repair' ? 'repair_orders' : 'feedbacks';
      const doneStatus = data.target_type === 'repair' ? '已完成' : '已处理';
      const target = await client.query(
        `SELECT id, owner_id, staff_id, status FROM ${table}
         WHERE id = $1 AND owner_id = $2
         FOR UPDATE`,
        [data.target_id, req.user.id]
      );

      const row = target.rows[0];
      if (!row) throw notFound('评价对象不存在');
      if (row.status !== doneStatus) throw badRequest('事项完成后才能评价');

      const inserted = await client.query(
        `INSERT INTO evaluations (owner_id, staff_id, target_type, target_id, score, content)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [req.user.id, row.staff_id, data.target_type, data.target_id, data.score, data.content ?? '']
      );
      await writeAudit(client, req, 'evaluation_create', data.target_type, data.target_id, {
        score: data.score
      });
      return inserted.rows[0];
    });
    res.status(201).json(result);
  }));

  app.get('/api/staff/profile', authRequired, requireRole('staff'), asyncHandler(async (req, res) => {
    const result = await query('SELECT * FROM staff WHERE id = $1', [req.user.id]);
    if (!result.rows[0]) throw notFound('物业人员不存在');
    res.json(publicStaff(result.rows[0]));
  }));

  app.put('/api/staff/profile', authRequired, requireRole('staff'), asyncHandler(async (req, res) => {
    const data = profileStaffSchema.parse(req.body);
    const result = await query(
      `UPDATE staff
       SET phone = $1, duty_type = $2, avatar_url = NULLIF($3, '')
       WHERE id = $4
       RETURNING *`,
      [data.phone, data.duty_type, data.avatar_url ?? '', req.user.id]
    );
    res.json(publicStaff(result.rows[0]));
  }));

  app.get('/api/staff/repairs', authRequired, requireRole('staff'), asyncHandler(async (req, res) => {
    const status = req.query.status;
    const params = [];
    let where = '';
    if (status) {
      params.push(status);
      where = 'WHERE r.status = $1';
    }
    const result = await query(
      `SELECT r.*, o.account AS owner_account, o.phone AS owner_phone, o.address AS owner_address, s.username AS staff_name
       FROM repair_orders r
       JOIN owners o ON o.id = r.owner_id
       LEFT JOIN staff s ON s.id = r.staff_id
       ${where}
       ORDER BY r.created_at DESC`,
      params
    );
    res.json(result.rows);
  }));

  app.put('/api/staff/repairs/:id', authRequired, requireRole('staff'), asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const data = repairUpdateSchema.parse(req.body);
    const result = await withTransaction(async (client) => {
      const current = await client.query('SELECT * FROM repair_orders WHERE id = $1 FOR UPDATE', [id]);
      const row = current.rows[0];
      if (!row) throw notFound('报修记录不存在');
      if (row.version !== data.version) throw conflict('报修记录已被其他人员更新，请刷新后重试');

      const updated = await client.query(
        `UPDATE repair_orders
         SET status = $1::varchar(20),
             handling_note = $2,
             staff_id = $3,
             version = version + 1,
             finished_at = CASE WHEN $1::varchar(20) = '已完成' THEN now() ELSE finished_at END
         WHERE id = $4
         RETURNING *`,
        [data.status, data.handling_note ?? '', req.user.id, id]
      );
      await writeAudit(client, req, 'repair_update', 'repair_order', id, {
        from_status: row.status,
        to_status: data.status
      });
      return updated.rows[0];
    });
    res.json(result);
  }));

  app.get('/api/staff/feedbacks', authRequired, requireRole('staff'), asyncHandler(async (req, res) => {
    const status = req.query.status;
    const params = [];
    let where = '';
    if (status) {
      params.push(status);
      where = 'WHERE f.status = $1';
    }
    const result = await query(
      `SELECT f.*, o.account AS owner_account, o.phone AS owner_phone, o.address AS owner_address, s.username AS staff_name
       FROM feedbacks f
       JOIN owners o ON o.id = f.owner_id
       LEFT JOIN staff s ON s.id = f.staff_id
       ${where}
       ORDER BY f.created_at DESC`,
      params
    );
    res.json(result.rows);
  }));

  app.put('/api/staff/feedbacks/:id', authRequired, requireRole('staff'), asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const data = feedbackUpdateSchema.parse(req.body);
    const result = await withTransaction(async (client) => {
      const current = await client.query('SELECT * FROM feedbacks WHERE id = $1 FOR UPDATE', [id]);
      const row = current.rows[0];
      if (!row) throw notFound('反馈记录不存在');
      if (row.version !== data.version) throw conflict('反馈记录已被其他人员更新，请刷新后重试');

      const updated = await client.query(
        `UPDATE feedbacks
         SET status = $1::varchar(20),
             handling_note = $2,
             staff_id = $3,
             version = version + 1,
             finished_at = CASE WHEN $1::varchar(20) = '已处理' THEN now() ELSE finished_at END
         WHERE id = $4
         RETURNING *`,
        [data.status, data.handling_note ?? '', req.user.id, id]
      );
      await writeAudit(client, req, 'feedback_update', 'feedback', id, {
        from_status: row.status,
        to_status: data.status
      });
      return updated.rows[0];
    });
    res.json(result);
  }));

  app.get('/api/staff/evaluations', authRequired, requireRole('staff'), asyncHandler(async (req, res) => {
    const result = await query(
      `SELECT e.*, o.account AS owner_account, s.username AS staff_name
       FROM evaluations e
       JOIN owners o ON o.id = e.owner_id
       LEFT JOIN staff s ON s.id = e.staff_id
       ORDER BY e.created_at DESC`
    );
    res.json(result.rows);
  }));

  app.get('/api/lost-found', authRequired, asyncHandler(async (req, res) => {
    const includeHidden = req.user.role === 'staff' && req.query.all === 'true';
    const result = await query(
      `SELECT lf.*, s.username AS created_by_name
       FROM lost_found lf
       LEFT JOIN staff s ON s.id = lf.created_by
       ${includeHidden ? '' : "WHERE lf.status <> '已下架'"}
       ORDER BY lf.created_at DESC`
    );
    res.json(result.rows);
  }));

  app.post('/api/staff/lost-found', authRequired, requireRole('staff'), asyncHandler(async (req, res) => {
    const data = lostFoundSchema.parse(req.body);
    const result = await withTransaction(async (client) => {
      const inserted = await client.query(
        `INSERT INTO lost_found (title, description, image_url, found_place, contact_phone, status, created_by)
         VALUES ($1, $2, NULLIF($3, ''), $4, $5, $6, $7)
         RETURNING *`,
        [data.title, data.description, data.image_url ?? '', data.found_place, data.contact_phone, data.status ?? '待认领', req.user.id]
      );
      await writeAudit(client, req, 'lost_found_create', 'lost_found', inserted.rows[0].id, {
        title: data.title
      });
      return inserted.rows[0];
    });
    res.status(201).json(result);
  }));

  app.put('/api/staff/lost-found/:id', authRequired, requireRole('staff'), asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const data = lostFoundSchema.parse(req.body);
    const result = await withTransaction(async (client) => {
      const updated = await client.query(
        `UPDATE lost_found
         SET title = $1,
             description = $2,
             image_url = NULLIF($3, ''),
             found_place = $4,
             contact_phone = $5,
             status = $6
         WHERE id = $7
         RETURNING *`,
        [data.title, data.description, data.image_url ?? '', data.found_place, data.contact_phone, data.status ?? '待认领', id]
      );
      if (!updated.rows[0]) throw notFound('失物招领不存在');
      await writeAudit(client, req, 'lost_found_update', 'lost_found', id, { status: data.status ?? '待认领' });
      return updated.rows[0];
    });
    res.json(result);
  }));

  app.delete('/api/staff/lost-found/:id', authRequired, requireRole('staff'), asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const result = await withTransaction(async (client) => {
      const updated = await client.query(
        `UPDATE lost_found SET status = '已下架' WHERE id = $1 RETURNING *`,
        [id]
      );
      if (!updated.rows[0]) throw notFound('失物招领不存在');
      await writeAudit(client, req, 'lost_found_hide', 'lost_found', id);
      return updated.rows[0];
    });
    res.json(result);
  }));

  app.get('/api/notices', authRequired, asyncHandler(async (req, res) => {
    const includeHidden = req.user.role === 'staff' && req.query.all === 'true';
    const result = await query(
      `SELECT n.*, s.username AS created_by_name
       FROM notices n
       LEFT JOIN staff s ON s.id = n.created_by
       ${includeHidden ? '' : "WHERE n.status = '已发布'"}
       ORDER BY n.published_at DESC`
    );
    res.json(result.rows);
  }));

  app.post('/api/staff/notices', authRequired, requireRole('staff'), asyncHandler(async (req, res) => {
    const data = noticeSchema.parse(req.body);
    const result = await withTransaction(async (client) => {
      const inserted = await client.query(
        `INSERT INTO notices (title, type, content, status, created_by)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [data.title, data.type, data.content, data.status ?? '已发布', req.user.id]
      );
      await writeAudit(client, req, 'notice_create', 'notice', inserted.rows[0].id, { title: data.title });
      return inserted.rows[0];
    });
    res.status(201).json(result);
  }));

  app.put('/api/staff/notices/:id', authRequired, requireRole('staff'), asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const data = noticeSchema.parse(req.body);
    const result = await withTransaction(async (client) => {
      const updated = await client.query(
        `UPDATE notices
         SET title = $1, type = $2, content = $3, status = $4
         WHERE id = $5
         RETURNING *`,
        [data.title, data.type, data.content, data.status ?? '已发布', id]
      );
      if (!updated.rows[0]) throw notFound('通知不存在');
      await writeAudit(client, req, 'notice_update', 'notice', id, { status: data.status ?? '已发布' });
      return updated.rows[0];
    });
    res.json(result);
  }));

  app.delete('/api/staff/notices/:id', authRequired, requireRole('staff'), asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const result = await withTransaction(async (client) => {
      const updated = await client.query(
        `UPDATE notices SET status = '已撤回' WHERE id = $1 RETURNING *`,
        [id]
      );
      if (!updated.rows[0]) throw notFound('通知不存在');
      await writeAudit(client, req, 'notice_revoke', 'notice', id);
      return updated.rows[0];
    });
    res.json(result);
  }));

  app.get('/api/audit-logs', authRequired, requireRole('staff'), asyncHandler(async (req, res) => {
    const result = await query(
      `SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100`
    );
    res.json(result.rows);
  }));

  app.use(handleError);

  return app;
}

export async function closeDatabase() {
  await pool.end();
}
