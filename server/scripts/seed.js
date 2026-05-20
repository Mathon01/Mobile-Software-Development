import { hashPassword } from '../src/auth.js';
import { pool, withTransaction } from '../src/db.js';

try {
  await withTransaction(async (client) => {
    const ownerHash = await hashPassword('123456');
    const staffHash = await hashPassword('123456');

    const owner = await client.query(
      `INSERT INTO owners (account, password_hash, phone, address, avatar_url)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (account) DO UPDATE
       SET phone = EXCLUDED.phone,
           address = EXCLUDED.address,
           avatar_url = EXCLUDED.avatar_url
       RETURNING id`,
      ['owner001', ownerHash, '13800000001', '幸福小区 3 栋 1201', 'https://api.dicebear.com/9.x/initials/svg?seed=Owner']
    );

    const staff = await client.query(
      `INSERT INTO staff (username, password_hash, phone, duty_type, avatar_url)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (username) DO UPDATE
       SET phone = EXCLUDED.phone,
           duty_type = EXCLUDED.duty_type,
           avatar_url = EXCLUDED.avatar_url
       RETURNING id`,
      ['staff001', staffHash, '13800000002', '维修', 'https://api.dicebear.com/9.x/initials/svg?seed=Staff']
    );

    const ownerId = owner.rows[0].id;
    const staffId = staff.rows[0].id;

    await client.query(
      `INSERT INTO notices (title, type, content, created_by)
       SELECT $1::varchar(150), $2::varchar(50), $3::text, $4::bigint
       WHERE NOT EXISTS (SELECT 1 FROM notices WHERE title = $1::varchar(150))`,
      ['电梯维护通知', '设施维护', '3 栋电梯将于明日上午 9:00-11:00 进行例行维护，请业主提前安排出行。', staffId]
    );

    await client.query(
      `INSERT INTO notices (title, type, content, created_by)
       SELECT $1::varchar(150), $2::varchar(50), $3::text, $4::bigint
       WHERE NOT EXISTS (SELECT 1 FROM notices WHERE title = $1::varchar(150))`,
      ['临时停水通知', '停水停电', '因小区二次供水设备检修，今晚 22:00-23:30 将临时停水。', staffId]
    );

    await client.query(
      `INSERT INTO lost_found (title, description, found_place, contact_phone, created_by)
       SELECT $1::varchar(100), $2::text, $3::varchar(255), $4::varchar(20), $5::bigint
       WHERE NOT EXISTS (SELECT 1 FROM lost_found WHERE title = $1::varchar(100) AND found_place = $3::varchar(255))`,
      ['蓝色门禁卡', '卡面有蓝色保护套，拾取后已交到物业前台。', '3 栋一楼大厅', '13800000002', staffId]
    );

    await client.query(
      `INSERT INTO repair_orders (owner_id, staff_id, order_type, category, description, address, status, handling_note)
       SELECT $1::bigint, $2::bigint, $3::varchar(20), $4::varchar(50), $5::text, $6::varchar(255), $7::varchar(20), $8::text
       WHERE NOT EXISTS (SELECT 1 FROM repair_orders WHERE owner_id = $1::bigint AND description = $5::text)`,
      [ownerId, staffId, '报修', '水电', '厨房水龙头漏水，请安排维修。', '幸福小区 3 栋 1201', '处理中', '已安排维修人员上门查看。']
    );

    await client.query(
      `INSERT INTO feedbacks (owner_id, staff_id, category, content, status, handling_note)
       SELECT $1::bigint, $2::bigint, $3::varchar(50), $4::text, $5::varchar(20), $6::text
       WHERE NOT EXISTS (SELECT 1 FROM feedbacks WHERE owner_id = $1::bigint AND content = $4::text)`,
      [ownerId, staffId, '公共设施', '地下车库 B 区照明不足。', '处理中', '已登记，将安排电工检查线路。']
    );
  });

  console.log('Seed data ready. Demo accounts: owner001/123456, staff001/123456.');
} finally {
  await pool.end();
}
