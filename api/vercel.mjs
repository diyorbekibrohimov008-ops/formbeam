// api/index.ts
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";

// netlify/lib/app.ts
import { Hono } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { z } from "zod";

// netlify/lib/crypto.ts
import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
function randomToken(byteLength = 24) {
  return randomBytes(byteLength).toString("hex");
}
function sha256Hex(input) {
  return createHash("sha256").update(input, "utf8").digest("hex");
}
function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}
function verifyPassword(password, stored) {
  const parts = stored.split(":");
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const actualBuf = scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, "hex");
  if (actualBuf.length !== expectedBuf.length) return false;
  return timingSafeEqual(actualBuf, expectedBuf);
}
function signHmacSha256(secret, payload) {
  const hex = createHmac("sha256", secret).update(payload, "utf8").digest("hex");
  return `sha256=${hex}`;
}
function verifyHmacSha256(secret, payload, signature) {
  if (!signature.startsWith("sha256=")) return false;
  const expected = signHmacSha256(secret, payload);
  const a = Buffer.from(signature, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}
function signSessionCookie(token, secret) {
  const sig = createHmac("sha256", secret).update(token, "utf8").digest("hex");
  return `${token}.${sig}`;
}
function verifySessionCookie(cookieValue, secret) {
  const dot = cookieValue.lastIndexOf(".");
  if (dot <= 0) return null;
  const token = cookieValue.slice(0, dot);
  const sig = cookieValue.slice(dot + 1);
  const expected = createHmac("sha256", secret).update(token, "utf8").digest("hex");
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return token;
}

// netlify/lib/db.ts
import { randomUUID } from "node:crypto";
function toIso(val) {
  if (val instanceof Date) return val.toISOString();
  return String(val ?? (/* @__PURE__ */ new Date()).toISOString());
}
function mapWorkspace(row) {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    plan: "free",
    resendApiKey: row.resend_api_key ? String(row.resend_api_key) : null,
    fromEmail: row.from_email ? String(row.from_email) : null,
    isDemo: Boolean(row.is_demo),
    createdAt: toIso(row.created_at)
  };
}
function mapForm(row) {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    name: String(row.name),
    slug: String(row.slug),
    honeypotField: String(row.honeypot_field ?? "_gotcha"),
    redirectUrl: row.redirect_url ? String(row.redirect_url) : null,
    allowedOrigins: row.allowed_origins ? String(row.allowed_origins) : null,
    leadMagnetEnabled: Boolean(row.lead_magnet_enabled),
    leadMagnetTitle: row.lead_magnet_title ? String(row.lead_magnet_title) : null,
    leadMagnetFilename: row.lead_magnet_filename ? String(row.lead_magnet_filename) : null,
    leadMagnetBlobKey: row.lead_magnet_blob_key ? String(row.lead_magnet_blob_key) : null,
    leadMagnetMime: row.lead_magnet_mime ? String(row.lead_magnet_mime) : null,
    leadMagnetDiscountCode: row.lead_magnet_discount_code ? String(row.lead_magnet_discount_code) : null,
    leadMagnetEmailField: String(row.lead_magnet_email_field ?? "email"),
    leadMagnetSubject: row.lead_magnet_subject ? String(row.lead_magnet_subject) : null,
    leadMagnetBody: row.lead_magnet_body ? String(row.lead_magnet_body) : null,
    createdAt: toIso(row.created_at),
    submissionCount: row.submission_count !== void 0 ? Number(row.submission_count) : void 0,
    spamCount: row.spam_count !== void 0 ? Number(row.spam_count) : void 0
  };
}
function mapSubmission(row) {
  const payload = typeof row.payload_json === "string" ? JSON.parse(row.payload_json) : row.payload_json ?? {};
  return {
    id: String(row.id),
    formId: String(row.form_id),
    workspaceId: String(row.workspace_id),
    payload,
    submitterEmail: row.submitter_email ? String(row.submitter_email) : null,
    submitterName: row.submitter_name ? String(row.submitter_name) : null,
    status: row.status ?? "new",
    notes: String(row.notes ?? ""),
    isSpam: Boolean(row.is_spam),
    sourceOrigin: row.source_origin ? String(row.source_origin) : null,
    ipAddress: row.ip_address ? String(row.ip_address) : null,
    userAgent: row.user_agent ? String(row.user_agent) : null,
    remoteSheetRowId: row.remote_sheet_row_id ? String(row.remote_sheet_row_id) : null,
    remoteNotionPageId: row.remote_notion_page_id ? String(row.remote_notion_page_id) : null,
    syncStatus: String(row.sync_status ?? "pending"),
    updatedAt: toIso(row.updated_at),
    createdAt: toIso(row.created_at)
  };
}
function mapFile(row) {
  return {
    id: String(row.id),
    submissionId: String(row.submission_id),
    formId: String(row.form_id),
    fieldName: String(row.field_name),
    filename: String(row.filename),
    mimeType: String(row.mime_type),
    sizeBytes: Number(row.size_bytes),
    blobKey: String(row.blob_key),
    createdAt: toIso(row.created_at)
  };
}
function mapWebhook(row) {
  return {
    id: String(row.id),
    formId: String(row.form_id),
    url: String(row.url),
    secret: String(row.secret),
    enabled: Boolean(row.enabled),
    createdAt: toIso(row.created_at)
  };
}
function mapWebhookDelivery(row) {
  const payload = typeof row.payload_json === "string" ? JSON.parse(row.payload_json) : row.payload_json ?? {};
  return {
    id: String(row.id),
    webhookId: String(row.webhook_id),
    submissionId: String(row.submission_id),
    formId: String(row.form_id),
    requestUrl: String(row.request_url),
    signature: String(row.signature),
    payload,
    responseStatus: row.response_status !== null && row.response_status !== void 0 ? Number(row.response_status) : null,
    responseBody: row.response_body ? String(row.response_body) : null,
    durationMs: row.duration_ms !== null && row.duration_ms !== void 0 ? Number(row.duration_ms) : null,
    status: row.status ?? "failed",
    createdAt: toIso(row.created_at)
  };
}
function mapEmailDelivery(row) {
  return {
    id: String(row.id),
    formId: String(row.form_id),
    submissionId: String(row.submission_id),
    recipientEmail: String(row.recipient_email),
    subject: String(row.subject),
    htmlBody: String(row.html_body),
    attachmentFilename: row.attachment_filename ? String(row.attachment_filename) : null,
    downloadToken: String(row.download_token),
    discountCode: row.discount_code ? String(row.discount_code) : null,
    transport: row.transport ?? "outbox",
    status: row.status ?? "outbox_ready",
    providerMessageId: row.provider_message_id ? String(row.provider_message_id) : null,
    errorMessage: row.error_message ? String(row.error_message) : null,
    createdAt: toIso(row.created_at)
  };
}
function mapSyncConnection(row) {
  const fieldMapping = typeof row.field_mapping_json === "string" ? JSON.parse(row.field_mapping_json) : row.field_mapping_json ?? {};
  return {
    id: String(row.id),
    formId: String(row.form_id),
    provider: row.provider,
    mode: row.mode ?? "sandbox",
    enabled: Boolean(row.enabled),
    targetId: row.target_id ? String(row.target_id) : null,
    targetName: row.target_name ? String(row.target_name) : null,
    apiToken: row.api_token ? String(row.api_token) : null,
    fieldMapping,
    lastSyncedAt: row.last_synced_at ? toIso(row.last_synced_at) : null,
    createdAt: toIso(row.created_at)
  };
}
function mapMirrorRow(row) {
  const remoteData = typeof row.remote_data_json === "string" ? JSON.parse(row.remote_data_json) : row.remote_data_json ?? {};
  return {
    id: String(row.id),
    connectionId: String(row.connection_id),
    submissionId: String(row.submission_id),
    externalRecordId: String(row.external_record_id),
    remoteStatus: row.remote_status ?? "new",
    remoteNotes: String(row.remote_notes ?? ""),
    remoteData,
    remoteUpdatedAt: toIso(row.remote_updated_at),
    lastPushedAt: toIso(row.last_pushed_at)
  };
}
function mapSyncEvent(row) {
  const details = typeof row.details_json === "string" ? JSON.parse(row.details_json) : row.details_json ?? {};
  return {
    id: String(row.id),
    connectionId: String(row.connection_id),
    formId: String(row.form_id),
    direction: row.direction,
    summary: String(row.summary),
    details,
    createdAt: toIso(row.created_at)
  };
}
function createFormBeamDb(pool) {
  return {
    async createWorkspace(input) {
      const id = `ws_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
      const { rows } = await pool.query(
        `INSERT INTO workspaces (id, name, email, password_hash, plan, is_demo)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [
          id,
          input.name,
          input.email.toLowerCase().trim(),
          input.passwordHash,
          input.plan ?? "free",
          Boolean(input.isDemo)
        ]
      );
      return mapWorkspace(rows[0]);
    },
    async getWorkspaceByEmail(email) {
      const { rows } = await pool.query(
        `SELECT * FROM workspaces WHERE email = $1 LIMIT 1`,
        [email.toLowerCase().trim()]
      );
      if (rows.length === 0) return null;
      return {
        workspace: mapWorkspace(rows[0]),
        passwordHash: String(rows[0].password_hash)
      };
    },
    async getWorkspaceById(id) {
      const { rows } = await pool.query(
        `SELECT * FROM workspaces WHERE id = $1 LIMIT 1`,
        [id]
      );
      return rows[0] ? mapWorkspace(rows[0]) : null;
    },
    async getDemoWorkspace() {
      const { rows } = await pool.query(
        `SELECT * FROM workspaces WHERE is_demo = TRUE LIMIT 1`
      );
      return rows[0] ? mapWorkspace(rows[0]) : null;
    },
    async updateWorkspace(id, patch) {
      const existing = await this.getWorkspaceById(id);
      if (!existing) throw new Error("Workspace not found");
      const { rows } = await pool.query(
        `UPDATE workspaces
         SET name = $2, plan = $3, resend_api_key = $4, from_email = $5
         WHERE id = $1
         RETURNING *`,
        [
          id,
          patch.name ?? existing.name,
          patch.plan ?? existing.plan,
          patch.resendApiKey !== void 0 ? patch.resendApiKey : existing.resendApiKey,
          patch.fromEmail !== void 0 ? patch.fromEmail : existing.fromEmail
        ]
      );
      return mapWorkspace(rows[0]);
    },
    async createSession(workspaceId) {
      const id = `sess_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
      const token = randomToken(24);
      const tokenHash = sha256Hex(token);
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1e3);
      await pool.query(
        `INSERT INTO sessions (id, workspace_id, token_hash, expires_at)
         VALUES ($1, $2, $3, $4)`,
        [id, workspaceId, tokenHash, expiresAt.toISOString()]
      );
      return { token, expiresAt };
    },
    async getWorkspaceBySessionToken(token) {
      const tokenHash = sha256Hex(token);
      const { rows } = await pool.query(
        `SELECT w.*
         FROM sessions s
         JOIN workspaces w ON w.id = s.workspace_id
         WHERE s.token_hash = $1 AND s.expires_at > NOW()
         LIMIT 1`,
        [tokenHash]
      );
      return rows[0] ? mapWorkspace(rows[0]) : null;
    },
    async deleteSession(token) {
      await pool.query(`DELETE FROM sessions WHERE token_hash = $1`, [sha256Hex(token)]);
    },
    async getMonthlySubmissionCount(workspaceId) {
      const { rows } = await pool.query(
        `SELECT COUNT(*)::int AS cnt
         FROM submissions
         WHERE workspace_id = $1
           AND is_spam = FALSE
           AND created_at >= date_trunc('month', NOW() AT TIME ZONE 'UTC')`,
        [workspaceId]
      );
      return Number(rows[0]?.cnt ?? 0);
    },
    async listForms(workspaceId) {
      const { rows } = await pool.query(
        `SELECT f.*,
           COUNT(s.id) FILTER (WHERE s.is_spam = FALSE)::int AS submission_count,
           COUNT(s.id) FILTER (WHERE s.is_spam = TRUE)::int AS spam_count
         FROM forms f
         LEFT JOIN submissions s ON s.form_id = f.id
         WHERE f.workspace_id = $1
         GROUP BY f.id
         ORDER BY f.created_at DESC`,
        [workspaceId]
      );
      return rows.map(mapForm);
    },
    async getFormById(id) {
      const { rows } = await pool.query(`SELECT * FROM forms WHERE id = $1 LIMIT 1`, [id]);
      return rows[0] ? mapForm(rows[0]) : null;
    },
    async getFormBySlug(slug) {
      const { rows } = await pool.query(
        `SELECT * FROM forms WHERE slug = $1 LIMIT 1`,
        [slug.toLowerCase().trim()]
      );
      return rows[0] ? mapForm(rows[0]) : null;
    },
    async createForm(input) {
      const id = `frm_${randomUUID().replace(/-/g, "").slice(0, 14)}`;
      const { rows } = await pool.query(
        `INSERT INTO forms (
           id, workspace_id, name, slug, honeypot_field, redirect_url, allowed_origins,
           lead_magnet_enabled, lead_magnet_title, lead_magnet_filename, lead_magnet_blob_key,
           lead_magnet_mime, lead_magnet_discount_code, lead_magnet_email_field,
           lead_magnet_subject, lead_magnet_body
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
         RETURNING *`,
        [
          id,
          input.workspaceId,
          input.name,
          input.slug.toLowerCase().trim(),
          input.honeypotField ?? "_gotcha",
          input.redirectUrl ?? null,
          input.allowedOrigins ?? "*",
          Boolean(input.leadMagnetEnabled),
          input.leadMagnetTitle ?? null,
          input.leadMagnetFilename ?? null,
          input.leadMagnetBlobKey ?? null,
          input.leadMagnetMime ?? "application/pdf",
          input.leadMagnetDiscountCode ?? null,
          input.leadMagnetEmailField ?? "email",
          input.leadMagnetSubject ?? null,
          input.leadMagnetBody ?? null
        ]
      );
      return mapForm(rows[0]);
    },
    async updateForm(id, patch) {
      const cur = await this.getFormById(id);
      if (!cur) throw new Error("Form not found");
      const { rows } = await pool.query(
        `UPDATE forms
         SET name = $2,
             honeypot_field = $3,
             redirect_url = $4,
             allowed_origins = $5,
             lead_magnet_enabled = $6,
             lead_magnet_title = $7,
             lead_magnet_filename = $8,
             lead_magnet_blob_key = $9,
             lead_magnet_mime = $10,
             lead_magnet_discount_code = $11,
             lead_magnet_email_field = $12,
             lead_magnet_subject = $13,
             lead_magnet_body = $14
         WHERE id = $1
         RETURNING *`,
        [
          id,
          patch.name ?? cur.name,
          patch.honeypotField ?? cur.honeypotField,
          patch.redirectUrl !== void 0 ? patch.redirectUrl : cur.redirectUrl,
          patch.allowedOrigins !== void 0 ? patch.allowedOrigins : cur.allowedOrigins,
          patch.leadMagnetEnabled !== void 0 ? patch.leadMagnetEnabled : cur.leadMagnetEnabled,
          patch.leadMagnetTitle !== void 0 ? patch.leadMagnetTitle : cur.leadMagnetTitle,
          patch.leadMagnetFilename !== void 0 ? patch.leadMagnetFilename : cur.leadMagnetFilename,
          patch.leadMagnetBlobKey !== void 0 ? patch.leadMagnetBlobKey : cur.leadMagnetBlobKey,
          patch.leadMagnetMime !== void 0 ? patch.leadMagnetMime : cur.leadMagnetMime,
          patch.leadMagnetDiscountCode !== void 0 ? patch.leadMagnetDiscountCode : cur.leadMagnetDiscountCode,
          patch.leadMagnetEmailField ?? cur.leadMagnetEmailField,
          patch.leadMagnetSubject !== void 0 ? patch.leadMagnetSubject : cur.leadMagnetSubject,
          patch.leadMagnetBody !== void 0 ? patch.leadMagnetBody : cur.leadMagnetBody
        ]
      );
      return mapForm(rows[0]);
    },
    async deleteForm(id) {
      await pool.query(`DELETE FROM forms WHERE id = $1`, [id]);
    },
    async createSubmission(input) {
      const id = `sub_${randomUUID().replace(/-/g, "").slice(0, 14)}`;
      const { rows } = await pool.query(
        `INSERT INTO submissions (
           id, form_id, workspace_id, payload_json, submitter_email, submitter_name,
           status, notes, is_spam, source_origin, ip_address, user_agent
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         RETURNING *`,
        [
          id,
          input.formId,
          input.workspaceId,
          JSON.stringify(input.payload),
          input.submitterEmail ?? null,
          input.submitterName ?? null,
          input.status ?? "new",
          input.notes ?? "",
          Boolean(input.isSpam),
          input.sourceOrigin ?? null,
          input.ipAddress ?? null,
          input.userAgent ?? null
        ]
      );
      return mapSubmission(rows[0]);
    },
    async listSubmissions(formId) {
      const { rows } = await pool.query(
        `SELECT * FROM submissions WHERE form_id = $1 ORDER BY created_at DESC LIMIT 250`,
        [formId]
      );
      const subs = rows.map(mapSubmission);
      if (subs.length === 0) return [];
      const { rows: fileRows } = await pool.query(
        `SELECT * FROM submission_files WHERE form_id = $1 ORDER BY created_at ASC`,
        [formId]
      );
      const filesBySub = /* @__PURE__ */ new Map();
      for (const fr of fileRows) {
        const f = mapFile(fr);
        const list = filesBySub.get(f.submissionId) ?? [];
        list.push(f);
        filesBySub.set(f.submissionId, list);
      }
      return subs.map((s) => ({ ...s, files: filesBySub.get(s.id) ?? [] }));
    },
    async getSubmissionById(id) {
      const { rows } = await pool.query(`SELECT * FROM submissions WHERE id = $1 LIMIT 1`, [id]);
      if (!rows[0]) return null;
      const sub = mapSubmission(rows[0]);
      const { rows: fileRows } = await pool.query(
        `SELECT * FROM submission_files WHERE submission_id = $1`,
        [id]
      );
      return { ...sub, files: fileRows.map(mapFile) };
    },
    async updateSubmission(id, patch) {
      const cur = await this.getSubmissionById(id);
      if (!cur) throw new Error("Submission not found");
      const { rows } = await pool.query(
        `UPDATE submissions
         SET status = $2,
             notes = $3,
             remote_sheet_row_id = $4,
             remote_notion_page_id = $5,
             sync_status = $6,
             updated_at = $7
         WHERE id = $1
         RETURNING *`,
        [
          id,
          patch.status ?? cur.status,
          patch.notes !== void 0 ? patch.notes : cur.notes,
          patch.remoteSheetRowId !== void 0 ? patch.remoteSheetRowId : cur.remoteSheetRowId,
          patch.remoteNotionPageId !== void 0 ? patch.remoteNotionPageId : cur.remoteNotionPageId,
          patch.syncStatus ?? cur.syncStatus,
          patch.updatedAt ?? (/* @__PURE__ */ new Date()).toISOString()
        ]
      );
      return { ...mapSubmission(rows[0]), files: cur.files ?? [] };
    },
    async deleteSubmission(id) {
      await pool.query(`DELETE FROM submissions WHERE id = $1`, [id]);
    },
    async createSubmissionFile(input) {
      const id = `fil_${randomUUID().replace(/-/g, "").slice(0, 14)}`;
      const { rows } = await pool.query(
        `INSERT INTO submission_files (id, submission_id, form_id, field_name, filename, mime_type, size_bytes, blob_key)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         RETURNING *`,
        [
          id,
          input.submissionId,
          input.formId,
          input.fieldName,
          input.filename,
          input.mimeType,
          input.sizeBytes,
          input.blobKey
        ]
      );
      return mapFile(rows[0]);
    },
    async getSubmissionFileById(id) {
      const { rows } = await pool.query(
        `SELECT * FROM submission_files WHERE id = $1 LIMIT 1`,
        [id]
      );
      return rows[0] ? mapFile(rows[0]) : null;
    },
    async listWebhooks(formId) {
      const { rows } = await pool.query(
        `SELECT * FROM webhooks WHERE form_id = $1 ORDER BY created_at DESC`,
        [formId]
      );
      return rows.map(mapWebhook);
    },
    async getWebhookById(id) {
      const { rows } = await pool.query(`SELECT * FROM webhooks WHERE id = $1 LIMIT 1`, [id]);
      return rows[0] ? mapWebhook(rows[0]) : null;
    },
    async createWebhook(input) {
      const id = `wh_${randomUUID().replace(/-/g, "").slice(0, 14)}`;
      const secret = input.secret ?? `whsec_${randomToken(16)}`;
      const { rows } = await pool.query(
        `INSERT INTO webhooks (id, form_id, url, secret, enabled)
         VALUES ($1,$2,$3,$4,TRUE)
         RETURNING *`,
        [id, input.formId, input.url, secret]
      );
      return mapWebhook(rows[0]);
    },
    async deleteWebhook(id) {
      await pool.query(`DELETE FROM webhooks WHERE id = $1`, [id]);
    },
    async createWebhookDelivery(input) {
      const id = `whd_${randomUUID().replace(/-/g, "").slice(0, 14)}`;
      const { rows } = await pool.query(
        `INSERT INTO webhook_deliveries (
           id, webhook_id, submission_id, form_id, request_url, signature,
           payload_json, response_status, response_body, duration_ms, status
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         RETURNING *`,
        [
          id,
          input.webhookId,
          input.submissionId,
          input.formId,
          input.requestUrl,
          input.signature,
          JSON.stringify(input.payload),
          input.responseStatus,
          input.responseBody,
          input.durationMs,
          input.status
        ]
      );
      return mapWebhookDelivery(rows[0]);
    },
    async listWebhookDeliveries(formId) {
      const { rows } = await pool.query(
        `SELECT * FROM webhook_deliveries WHERE form_id = $1 ORDER BY created_at DESC LIMIT 50`,
        [formId]
      );
      return rows.map(mapWebhookDelivery);
    },
    async getWebhookDeliveryById(id) {
      const { rows } = await pool.query(
        `SELECT * FROM webhook_deliveries WHERE id = $1 LIMIT 1`,
        [id]
      );
      return rows[0] ? mapWebhookDelivery(rows[0]) : null;
    },
    async createEmailDelivery(input) {
      const id = `eml_${randomUUID().replace(/-/g, "").slice(0, 14)}`;
      const { rows } = await pool.query(
        `INSERT INTO email_deliveries (
           id, form_id, submission_id, recipient_email, subject, html_body,
           attachment_filename, download_token, discount_code, transport, status,
           provider_message_id, error_message
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
         RETURNING *`,
        [
          id,
          input.formId,
          input.submissionId,
          input.recipientEmail,
          input.subject,
          input.htmlBody,
          input.attachmentFilename,
          input.downloadToken,
          input.discountCode,
          input.transport,
          input.status,
          input.providerMessageId ?? null,
          input.errorMessage ?? null
        ]
      );
      return mapEmailDelivery(rows[0]);
    },
    async listEmailDeliveries(formId) {
      const { rows } = await pool.query(
        `SELECT * FROM email_deliveries WHERE form_id = $1 ORDER BY created_at DESC LIMIT 50`,
        [formId]
      );
      return rows.map(mapEmailDelivery);
    },
    async getEmailDeliveryByToken(token) {
      const { rows } = await pool.query(
        `SELECT * FROM email_deliveries WHERE download_token = $1 LIMIT 1`,
        [token]
      );
      return rows[0] ? mapEmailDelivery(rows[0]) : null;
    },
    async listSyncConnections(formId) {
      const { rows } = await pool.query(
        `SELECT * FROM sync_connections WHERE form_id = $1 ORDER BY provider ASC`,
        [formId]
      );
      return rows.map(mapSyncConnection);
    },
    async listAllLiveSyncConnections() {
      const { rows } = await pool.query(
        `SELECT * FROM sync_connections WHERE enabled = TRUE AND mode = 'live_api'`
      );
      return rows.map(mapSyncConnection);
    },
    async upsertSyncConnection(input) {
      const existingRows = await pool.query(
        `SELECT * FROM sync_connections WHERE form_id = $1 AND provider = $2 LIMIT 1`,
        [input.formId, input.provider]
      );
      const existing = existingRows.rows[0];
      if (existing) {
        const { rows: rows2 } = await pool.query(
          `UPDATE sync_connections
           SET enabled = $3,
               mode = $4,
               target_id = $5,
               target_name = $6,
               api_token = $7,
               field_mapping_json = $8
           WHERE form_id = $1 AND provider = $2
           RETURNING *`,
          [
            input.formId,
            input.provider,
            input.enabled,
            input.mode,
            input.targetId !== void 0 ? input.targetId : existing.target_id,
            input.targetName !== void 0 ? input.targetName : existing.target_name,
            input.apiToken !== void 0 ? input.apiToken : existing.api_token,
            JSON.stringify(
              input.fieldMapping ?? existing.field_mapping_json ?? {}
            )
          ]
        );
        return mapSyncConnection(rows2[0]);
      }
      const id = `syn_${randomUUID().replace(/-/g, "").slice(0, 14)}`;
      const { rows } = await pool.query(
        `INSERT INTO sync_connections (
           id, form_id, provider, mode, enabled, target_id, target_name, api_token, field_mapping_json
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         RETURNING *`,
        [
          id,
          input.formId,
          input.provider,
          input.mode,
          input.enabled,
          input.targetId ?? null,
          input.targetName ?? null,
          input.apiToken ?? null,
          JSON.stringify(input.fieldMapping ?? {})
        ]
      );
      return mapSyncConnection(rows[0]);
    },
    async touchSyncConnection(id) {
      await pool.query(`UPDATE sync_connections SET last_synced_at = NOW() WHERE id = $1`, [id]);
    },
    async listMirrorRows(formId) {
      const { rows } = await pool.query(
        `SELECT m.*
         FROM sync_mirror_rows m
         JOIN sync_connections c ON c.id = m.connection_id
         WHERE c.form_id = $1
         ORDER BY m.last_pushed_at DESC`,
        [formId]
      );
      return rows.map(mapMirrorRow);
    },
    async listMirrorRowsForConnection(connectionId) {
      const { rows } = await pool.query(
        `SELECT * FROM sync_mirror_rows WHERE connection_id = $1 ORDER BY last_pushed_at DESC`,
        [connectionId]
      );
      return rows.map(mapMirrorRow);
    },
    async getMirrorRowById(id) {
      const { rows } = await pool.query(
        `SELECT * FROM sync_mirror_rows WHERE id = $1 LIMIT 1`,
        [id]
      );
      return rows[0] ? mapMirrorRow(rows[0]) : null;
    },
    async getMirrorRowOwnerWorkspace(rowId) {
      const { rows } = await pool.query(
        `SELECT f.id AS form_id, f.workspace_id
         FROM sync_mirror_rows m
         JOIN sync_connections c ON c.id = m.connection_id
         JOIN forms f ON f.id = c.form_id
         WHERE m.id = $1
         LIMIT 1`,
        [rowId]
      );
      if (!rows[0]) return null;
      return {
        formId: String(rows[0].form_id),
        workspaceId: String(rows[0].workspace_id)
      };
    },
    async upsertMirrorRow(input) {
      const id = `mrw_${randomUUID().replace(/-/g, "").slice(0, 14)}`;
      const nowIso = (/* @__PURE__ */ new Date()).toISOString();
      const { rows } = await pool.query(
        `INSERT INTO sync_mirror_rows (
           id, connection_id, submission_id, external_record_id, remote_status,
           remote_notes, remote_data_json, remote_updated_at, last_pushed_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         ON CONFLICT (connection_id, submission_id) DO UPDATE SET
           external_record_id = EXCLUDED.external_record_id,
           remote_status = EXCLUDED.remote_status,
           remote_notes = EXCLUDED.remote_notes,
           remote_data_json = EXCLUDED.remote_data_json,
           remote_updated_at = EXCLUDED.remote_updated_at,
           last_pushed_at = EXCLUDED.last_pushed_at
         RETURNING *`,
        [
          id,
          input.connectionId,
          input.submissionId,
          input.externalRecordId,
          input.remoteStatus,
          input.remoteNotes,
          JSON.stringify(input.remoteData),
          input.remoteUpdatedAt ?? nowIso,
          nowIso
        ]
      );
      return mapMirrorRow(rows[0]);
    },
    async updateMirrorRow(id, patch) {
      const cur = await this.getMirrorRowById(id);
      if (!cur) throw new Error("Mirror row not found");
      const { rows } = await pool.query(
        `UPDATE sync_mirror_rows
         SET remote_status = $2,
             remote_notes = $3,
             remote_updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [
          id,
          patch.remoteStatus ?? cur.remoteStatus,
          patch.remoteNotes !== void 0 ? patch.remoteNotes : cur.remoteNotes
        ]
      );
      return mapMirrorRow(rows[0]);
    },
    async createSyncEvent(input) {
      const id = `sev_${randomUUID().replace(/-/g, "").slice(0, 14)}`;
      const { rows } = await pool.query(
        `INSERT INTO sync_events (id, connection_id, form_id, direction, summary, details_json)
         VALUES ($1,$2,$3,$4,$5,$6)
         RETURNING *`,
        [
          id,
          input.connectionId,
          input.formId,
          input.direction,
          input.summary,
          JSON.stringify(input.details ?? {})
        ]
      );
      return mapSyncEvent(rows[0]);
    },
    async listSyncEvents(formId) {
      const { rows } = await pool.query(
        `SELECT * FROM sync_events WHERE form_id = $1 ORDER BY created_at DESC LIMIT 60`,
        [formId]
      );
      return rows.map(mapSyncEvent);
    }
  };
}
function createDemoPasswordHash() {
  return hashPassword("demo-workspace-pass");
}

// netlify/lib/pdf.ts
function escapePdfText(input) {
  return input.replace(/[^\x20-\x7E]/g, " ").replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}
function wrapLine(text, maxChars = 76) {
  const words = text.trim().split(/\s+/);
  const result = [];
  let current = "";
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxChars) {
      current += ` ${w}`;
    } else {
      result.push(current);
      current = w;
    }
  }
  if (current) result.push(current);
  return result.length > 0 ? result : [""];
}
function generateLeadMagnetPdf(options) {
  const ops = [];
  ops.push("0.059 0.090 0.165 rg 48 725 516 54 re f");
  ops.push("BT /F2 18 Tf 1 1 1 rg 64 748 Td (" + escapePdfText(options.title) + ") Tj ET");
  let y = 695;
  if (options.subtitle) {
    ops.push(
      `BT /F1 11 Tf 0.25 0.32 0.42 rg 48 ${y} Td (${escapePdfText(options.subtitle)}) Tj ET`
    );
    y -= 24;
  }
  if (options.discountCode) {
    ops.push(`0.92 0.99 0.96 rg 48 ${y - 26} 516 38 re f`);
    ops.push(`0.02 0.59 0.41 RG 1 w 48 ${y - 26} 516 38 re S`);
    ops.push(
      `BT /F2 13 Tf 0.02 0.45 0.31 rg 64 ${y - 12} Td (Discount Code: ${escapePdfText(options.discountCode)}) Tj ET`
    );
    y -= 52;
  }
  for (const raw of options.lines) {
    for (const line of wrapLine(raw)) {
      if (y < 64) break;
      ops.push(
        `BT /F1 11 Tf 0.09 0.12 0.18 rg 48 ${y} Td (${escapePdfText(line)}) Tj ET`
      );
      y -= 17;
    }
    y -= 6;
  }
  ops.push(
    "BT /F1 9 Tf 0.45 0.50 0.58 rg 48 40 Td (Delivered natively by FormBeam Serverless Static Forms) Tj ET"
  );
  const streamContent = ops.join("\n") + "\n";
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n",
    `6 0 obj
<< /Length ${Buffer.byteLength(streamContent, "utf8")} >>
stream
${streamContent}endstream
endobj
`
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }
  const xrefOffset = Buffer.byteLength(pdf, "utf8");
  pdf += `xref
0 ${objects.length + 1}
`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n 
`;
  }
  pdf += `trailer
<< /Size ${objects.length + 1} /Root 1 0 R >>
startxref
${xrefOffset}
%%EOF
`;
  return new TextEncoder().encode(pdf);
}

// netlify/lib/demo-seed.ts
var DEMO_EMAIL = "demo@formbeam.dev";
async function ensureDemoWorkspace(db, blobs) {
  const existing = await db.getDemoWorkspace();
  if (existing) {
    const forms = await db.listForms(existing.id);
    const hasShowcase = forms.some((f) => f.slug === "ebook-download");
    if (hasShowcase) return existing;
  }
  let ws = existing;
  if (!ws) {
    try {
      ws = await db.createWorkspace({
        name: "StaticStack Studio (Demo)",
        email: DEMO_EMAIL,
        passwordHash: createDemoPasswordHash(),
        plan: "free",
        isDemo: true
      });
    } catch {
      const found = await db.getWorkspaceByEmail(DEMO_EMAIL);
      if (!found) throw new Error("Failed to initialize demo workspace");
      ws = found.workspace;
    }
  }
  const existingForms = await db.listForms(ws.id);
  if (existingForms.some((f) => f.slug === "ebook-download")) {
    return ws;
  }
  const pdfBlobKey = `lead-magnets/${ws.id}/static-stack-playbook.pdf`;
  const pdfBytes = generateLeadMagnetPdf({
    title: "The Static-Stack Lead Magnet Playbook",
    subtitle: "How to Ditch Formspree & Zapier on Webflow, Hugo, Astro & Next.js",
    discountCode: "BEAM20",
    lines: [
      "1. Swap your HTML form action URL to FormBeam \u2014 100% free forever with unlimited submissions.",
      "2. Accept file uploads and signed webhooks with zero monthly fees or paywalls.",
      "3. Auto-attach whitepapers, PDFs, and promo codes right when someone submits.",
      "4. Keep Google Sheets and Notion databases synchronized both ways."
    ]
  });
  await blobs.put(pdfBlobKey, pdfBytes, {
    contentType: "application/pdf",
    filename: "static-stack-playbook.pdf"
  });
  const ebookForm = await db.createForm({
    workspaceId: ws.id,
    name: "Playbook Lead Magnet",
    slug: "ebook-download",
    honeypotField: "_gotcha",
    leadMagnetEnabled: true,
    leadMagnetTitle: "The Static-Stack Lead Magnet Playbook",
    leadMagnetFilename: "static-stack-playbook.pdf",
    leadMagnetBlobKey: pdfBlobKey,
    leadMagnetMime: "application/pdf",
    leadMagnetDiscountCode: "BEAM20",
    leadMagnetEmailField: "email",
    leadMagnetSubject: "Your Static-Stack Playbook + {{discount_code}}, {{name}}",
    leadMagnetBody: "Hi {{name}},\n\nThanks for trying FormBeam! Download your PDF whitepaper here: {{download_url}}\n\nUse promo code {{discount_code}} anytime."
  });
  const intakeForm = await db.createForm({
    workspaceId: ws.id,
    name: "Webflow Agency Intake",
    slug: "agency-intake",
    honeypotField: "_gotcha"
  });
  await db.createForm({
    workspaceId: ws.id,
    name: "Astro Launch Waitlist",
    slug: "astro-waitlist",
    honeypotField: "_gotcha"
  });
  const wh = await db.createWebhook({
    formId: ebookForm.id,
    url: "https://hooks.slack.com/services/T000/B000/DEMO_ECHO"
  });
  const sub1 = await db.createSubmission({
    formId: ebookForm.id,
    workspaceId: ws.id,
    payload: {
      name: "Maya Chen",
      email: "maya@webflowcraft.co",
      company: "WebflowCraft",
      message: "Moving 12 client sites off Formspree Starter"
    },
    submitterEmail: "maya@webflowcraft.co",
    submitterName: "Maya Chen",
    status: "qualified",
    notes: "High-intent agency switcher (12 sites)",
    isSpam: false
  });
  const sub2 = await db.createSubmission({
    formId: ebookForm.id,
    workspaceId: ws.id,
    payload: {
      name: "Jonas Berg",
      email: "jonas@hugo-docs.org",
      message: "Need Notion two-way sync for developer beta"
    },
    submitterEmail: "jonas@hugo-docs.org",
    submitterName: "Jonas Berg",
    status: "new",
    notes: "",
    isSpam: false
  });
  await db.createSubmission({
    formId: ebookForm.id,
    workspaceId: ws.id,
    payload: {
      name: "SEO Bot",
      email: "bot@spam.invalid",
      _gotcha: "http://backlinks.invalid"
    },
    submitterEmail: "bot@spam.invalid",
    submitterName: "SEO Bot",
    isSpam: true
  });
  const briefBlobKey = `uploads/${intakeForm.id}/sample-brief.txt`;
  const briefBytes = new TextEncoder().encode(
    "Client: Northstar Robotics\nStack: Astro + Tailwind\nTarget launch: Dec 2026\nNeeds: Contact form + RFP PDF upload + Notion CRM sync.\n"
  );
  await blobs.put(briefBlobKey, briefBytes, {
    contentType: "text/plain",
    filename: "northstar-rfp-brief.txt"
  });
  const intakeSub = await db.createSubmission({
    formId: intakeForm.id,
    workspaceId: ws.id,
    payload: {
      name: "Elena Rostova",
      email: "elena@northstar.ai",
      budget: "$15k-$25k"
    },
    submitterEmail: "elena@northstar.ai",
    submitterName: "Elena Rostova",
    status: "contacted",
    notes: "Reviewed RFP attachment"
  });
  await db.createSubmissionFile({
    submissionId: intakeSub.id,
    formId: intakeForm.id,
    fieldName: "rfp_document",
    filename: "northstar-rfp-brief.txt",
    mimeType: "text/plain",
    sizeBytes: briefBytes.byteLength,
    blobKey: briefBlobKey
  });
  const whPayload = {
    event: "submission.created",
    formSlug: ebookForm.slug,
    submissionId: sub1.id,
    data: sub1.payload
  };
  await db.createWebhookDelivery({
    webhookId: wh.id,
    submissionId: sub1.id,
    formId: ebookForm.id,
    requestUrl: wh.url,
    signature: signHmacSha256(wh.secret, JSON.stringify(whPayload)),
    payload: whPayload,
    responseStatus: 200,
    responseBody: '{"ok":true}',
    durationMs: 42,
    status: "success"
  });
  const dlToken = randomToken(18);
  await db.createEmailDelivery({
    formId: ebookForm.id,
    submissionId: sub1.id,
    recipientEmail: "maya@webflowcraft.co",
    subject: "Your Static-Stack Playbook + BEAM20, Maya Chen",
    htmlBody: `<p>Hi Maya Chen,</p><p>Thanks for trying FormBeam! Download your PDF whitepaper: <a href="/d/${dlToken}">static-stack-playbook.pdf</a></p><p>Use promo code <strong>BEAM20</strong> anytime.</p>`,
    attachmentFilename: "static-stack-playbook.pdf",
    downloadToken: dlToken,
    discountCode: "BEAM20",
    transport: "outbox",
    status: "outbox_ready"
  });
  const gsConn = await db.upsertSyncConnection({
    formId: ebookForm.id,
    provider: "google_sheets",
    enabled: true,
    mode: "sandbox",
    targetName: "Q4 Static Leads (Google Sheet)",
    fieldMapping: { email: "Email", name: "Full Name", status: "Status", notes: "Notes" }
  });
  const ntConn = await db.upsertSyncConnection({
    formId: ebookForm.id,
    provider: "notion",
    enabled: true,
    mode: "sandbox",
    targetName: "Agency Switcher CRM (Notion DB)",
    fieldMapping: { email: "Email", name: "Lead", status: "Stage", notes: "Notes" }
  });
  await db.upsertMirrorRow({
    connectionId: gsConn.id,
    submissionId: sub1.id,
    externalRecordId: "sheet_row_2",
    remoteStatus: "qualified",
    remoteNotes: "High-intent agency switcher (12 sites)",
    remoteData: { email: "maya@webflowcraft.co", name: "Maya Chen" }
  });
  await db.upsertMirrorRow({
    connectionId: ntConn.id,
    submissionId: sub2.id,
    externalRecordId: "notion_page_91a2",
    remoteStatus: "new",
    remoteNotes: "",
    remoteData: { email: "jonas@hugo-docs.org", name: "Jonas Berg" }
  });
  await db.updateSubmission(sub1.id, {
    remoteSheetRowId: "sheet_row_2",
    syncStatus: "synced"
  });
  await db.updateSubmission(sub2.id, {
    remoteNotionPageId: "notion_page_91a2",
    syncStatus: "synced"
  });
  await db.createSyncEvent({
    connectionId: gsConn.id,
    formId: ebookForm.id,
    direction: "outbound_push",
    summary: "Pushed Maya Chen (maya@webflowcraft.co) to Q4 Static Leads (Google Sheet)",
    details: { rowId: "sheet_row_2" }
  });
  await db.createSyncEvent({
    connectionId: ntConn.id,
    formId: ebookForm.id,
    direction: "outbound_push",
    summary: "Created Notion page for Jonas Berg (jonas@hugo-docs.org)",
    details: { pageId: "notion_page_91a2" }
  });
  return ws;
}

// netlify/lib/services/lead-magnet.ts
function escapeHtml(text) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function interpolate(template, vars) {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key) => {
    return vars[key] ?? "";
  });
}
async function deliverLeadMagnet(params) {
  const { db, blobs, form, workspace, submission, baseUrl } = params;
  if (!form.leadMagnetEnabled) return null;
  const emailField = form.leadMagnetEmailField || "email";
  const rawRecipient = submission.payload[emailField] ?? submission.submitterEmail ?? submission.payload.email;
  const recipientEmail = typeof rawRecipient === "string" ? rawRecipient.trim() : "";
  if (!recipientEmail || !recipientEmail.includes("@")) {
    return null;
  }
  let blobKey = form.leadMagnetBlobKey;
  let filename = form.leadMagnetFilename ?? "lead-magnet.pdf";
  let mimeType = form.leadMagnetMime ?? "application/pdf";
  if (!blobKey || !await blobs.get(blobKey)) {
    const title = form.leadMagnetTitle ?? `${form.name} Guide`;
    const pdf = generateLeadMagnetPdf({
      title,
      subtitle: `Prepared for ${submission.submitterName || recipientEmail}`,
      discountCode: form.leadMagnetDiscountCode ?? void 0,
      lines: [
        `Thank you for submitting ${form.name}.`,
        "Your requested whitepaper and resources are ready below."
      ]
    });
    blobKey = `lead-magnets/${form.workspaceId}/${form.id}/auto-guide.pdf`;
    filename = `${form.slug}-guide.pdf`;
    mimeType = "application/pdf";
    await blobs.put(blobKey, pdf, { contentType: mimeType, filename });
    await db.updateForm(form.id, {
      leadMagnetBlobKey: blobKey,
      leadMagnetFilename: filename,
      leadMagnetMime: mimeType
    });
  }
  const downloadToken = randomToken(18);
  const downloadUrl = `${baseUrl.replace(/\/$/, "")}/d/${downloadToken}`;
  const discountCode = form.leadMagnetDiscountCode ?? "";
  const name = submission.submitterName || "there";
  const plainVars = {
    name,
    email: recipientEmail,
    discount_code: discountCode,
    download_url: downloadUrl,
    form_name: form.name
  };
  const subject = interpolate(
    form.leadMagnetSubject || "Your download from {{form_name}}",
    plainVars
  );
  const rawBody = form.leadMagnetBody || "Hi {{name}},\n\nYour requested file is ready: {{download_url}}\n\nDiscount code: {{discount_code}}";
  const safeVars = {
    name: escapeHtml(name),
    email: escapeHtml(recipientEmail),
    discount_code: discountCode ? `<strong style="background:#ecfdf5;color:#065f46;padding:2px 6px;border-radius:4px;">${escapeHtml(discountCode)}</strong>` : "",
    download_url: `<a href="${escapeHtml(downloadUrl)}" style="color:#059669;font-weight:600;">Download ${escapeHtml(filename)}</a>`,
    form_name: escapeHtml(form.name)
  };
  const htmlContent = interpolate(escapeHtml(rawBody), safeVars).replace(/\n/g, "<br/>");
  const htmlBody = `<div style="font-family:sans-serif;line-height:1.6;color:#0f172a;">${htmlContent}</div>`;
  const resendKey = workspace.resendApiKey || params.envResendApiKey;
  let transport = "outbox";
  let status = "outbox_ready";
  let providerMessageId = null;
  let errorMessage = null;
  if (resendKey) {
    transport = "resend";
    try {
      const fetcher = params.fetcher ?? fetch;
      const asset = await blobs.get(blobKey);
      const attachments = asset ? [
        {
          filename,
          content: Buffer.from(asset.data).toString("base64")
        }
      ] : [];
      const res = await fetcher("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          from: workspace.fromEmail || "FormBeam <onboarding@resend.dev>",
          to: [recipientEmail],
          subject,
          html: htmlBody,
          attachments
        }),
        signal: AbortSignal.timeout(8e3)
      });
      const resText = await res.text();
      if (res.ok) {
        status = "sent";
        try {
          const parsed = JSON.parse(resText);
          providerMessageId = parsed.id ?? null;
        } catch {
          providerMessageId = null;
        }
      } else {
        status = "failed";
        errorMessage = `Resend HTTP ${res.status}: ${resText.slice(0, 240)}`;
      }
    } catch (err) {
      status = "failed";
      errorMessage = err instanceof Error ? err.message : "Email transport error";
    }
  }
  return db.createEmailDelivery({
    formId: form.id,
    submissionId: submission.id,
    recipientEmail,
    subject,
    htmlBody,
    attachmentFilename: filename,
    downloadToken,
    discountCode: discountCode || null,
    transport,
    status,
    providerMessageId,
    errorMessage
  });
}

// netlify/lib/services/webhooks.ts
async function deliverSingleWebhook(params) {
  const { db, webhook, formSlug, submission } = params;
  const fetcher = params.fetcher ?? fetch;
  const payload = {
    event: "submission.created",
    formId: submission.formId,
    formSlug,
    submissionId: submission.id,
    submittedAt: submission.createdAt,
    data: submission.payload,
    files: (submission.files ?? []).map((f) => ({
      id: f.id,
      fieldName: f.fieldName,
      filename: f.filename,
      mimeType: f.mimeType,
      sizeBytes: f.sizeBytes
    }))
  };
  const bodyStr = JSON.stringify(payload);
  const signature = signHmacSha256(webhook.secret, bodyStr);
  const started = Date.now();
  let responseStatus = null;
  let responseBody = null;
  let status = "failed";
  try {
    if (!params.fetcher && !isSafeWebhookUrl(webhook.url)) {
      throw new Error("Blocked unsafe webhook target URL (private or invalid protocol).");
    }
    const res = await fetcher(webhook.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-FormBeam-Signature": signature,
        "X-FormBeam-Event": "submission.created",
        "User-Agent": "FormBeam-Webhooks/1.0"
      },
      body: bodyStr,
      signal: AbortSignal.timeout(8e3)
    });
    responseStatus = res.status;
    responseBody = (await res.text()).slice(0, 500);
    status = res.ok ? "success" : "failed";
  } catch (err) {
    responseBody = err instanceof Error ? err.message : "Network error";
    status = "failed";
  }
  return db.createWebhookDelivery({
    webhookId: webhook.id,
    submissionId: submission.id,
    formId: submission.formId,
    requestUrl: webhook.url,
    signature,
    payload,
    responseStatus,
    responseBody,
    durationMs: Date.now() - started,
    status
  });
}
function isSafeWebhookUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return false;
    }
    if (parsed.username || parsed.password) {
      return false;
    }
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal") || host === "::1" || host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80") || host.includes(":")) {
      return false;
    }
    const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
    if (ipv4) {
      const p = ipv4.slice(1).map(Number);
      if (p.some((n) => n > 255) || p[0] === 10 || p[0] === 127 || p[0] === 0 || p[0] === 169 && p[1] === 254 || p[0] === 172 && p[1] >= 16 && p[1] <= 31 || p[0] === 192 && p[1] === 168 || p[0] === 100 && p[1] >= 64 && p[1] <= 127) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}
async function dispatchWebhooks(params) {
  const webhooks = await params.db.listWebhooks(params.form.id);
  const enabled = webhooks.filter((w) => w.enabled);
  if (enabled.length === 0) return [];
  return Promise.all(
    enabled.map(
      (webhook) => deliverSingleWebhook({
        db: params.db,
        webhook,
        formSlug: params.form.slug,
        submission: params.submission,
        fetcher: params.fetcher
      })
    )
  );
}

// netlify/lib/services/sync.ts
var VALID_STATUSES = /* @__PURE__ */ new Set(["new", "qualified", "contacted", "archived"]);
function normalizeStatus(raw) {
  if (typeof raw !== "string") return null;
  const val = raw.trim().toLowerCase();
  return VALID_STATUSES.has(val) ? val : null;
}
async function pushToExternalGoogleSheet(conn, sub, fetcher) {
  if (!conn.apiToken || !conn.targetId) {
    throw new Error("Google Sheets Spreadsheet ID and OAuth token required for live_api mode");
  }
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(conn.targetId)}/values/A1:append?valueInputOption=USER_ENTERED`;
  const row = [
    sub.id,
    sub.createdAt,
    sub.submitterEmail ?? "",
    sub.submitterName ?? "",
    sub.status,
    sub.notes,
    JSON.stringify(sub.payload)
  ];
  const res = await fetcher(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${conn.apiToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ values: [row] }),
    signal: AbortSignal.timeout(8e3)
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Google Sheets API ${res.status}: ${text.slice(0, 220)}`);
  }
  const json = JSON.parse(text);
  return json.updates?.updatedRange ?? `sheet_row_${Date.now()}`;
}
async function pushToExternalNotion(conn, sub, fetcher) {
  if (!conn.apiToken || !conn.targetId) {
    throw new Error("Notion Database ID and Integration Secret required for live_api mode");
  }
  const titleProp = conn.fieldMapping.name || "Name";
  const emailProp = conn.fieldMapping.email || "Email";
  const statusProp = conn.fieldMapping.status || "Status";
  const notesProp = conn.fieldMapping.notes || "Notes";
  const subIdProp = conn.fieldMapping.submissionId || "Submission ID";
  const res = await fetcher("https://api.notion.com/v1/pages", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${conn.apiToken}`,
      "Notion-Version": "2022-06-28",
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      parent: { database_id: conn.targetId },
      properties: {
        [titleProp]: {
          title: [{ text: { content: sub.submitterName || sub.submitterEmail || sub.id } }]
        },
        [emailProp]: {
          email: sub.submitterEmail || void 0
        },
        [statusProp]: {
          rich_text: [{ text: { content: sub.status } }]
        },
        [notesProp]: {
          rich_text: [{ text: { content: sub.notes || "" } }]
        },
        [subIdProp]: {
          rich_text: [{ text: { content: sub.id } }]
        }
      }
    }),
    signal: AbortSignal.timeout(8e3)
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Notion API ${res.status}: ${text.slice(0, 220)}`);
  }
  const json = JSON.parse(text);
  return json.id ?? `notion_${Date.now()}`;
}
async function pushSubmissionToIntegrations(params) {
  const { db, form, submission } = params;
  const fetcher = params.fetcher ?? fetch;
  const connections = await db.listSyncConnections(form.id);
  const enabled = connections.filter((c) => c.enabled);
  const results = [];
  for (const conn of enabled) {
    let externalId = conn.provider === "google_sheets" ? `sheet_row_${submission.id.slice(-6)}` : `notion_page_${submission.id.slice(-6)}`;
    let summary = "";
    if (conn.mode === "live_api") {
      try {
        externalId = conn.provider === "google_sheets" ? await pushToExternalGoogleSheet(conn, submission, fetcher) : await pushToExternalNotion(conn, submission, fetcher);
        summary = `Live pushed ${submission.submitterEmail || submission.id} (${externalId})`;
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Live API push failed";
        await db.createSyncEvent({
          connectionId: conn.id,
          formId: form.id,
          direction: "outbound_push",
          summary: `Live API fallback to mirror: ${msg}`,
          details: { submissionId: submission.id, error: msg }
        });
        summary = `Mirrored locally after live API notice: ${msg}`;
      }
    } else {
      summary = `Pushed ${submission.submitterEmail || submission.id} to ${conn.targetName || conn.provider}`;
    }
    await db.upsertMirrorRow({
      connectionId: conn.id,
      submissionId: submission.id,
      externalRecordId: externalId,
      remoteStatus: submission.status,
      remoteNotes: submission.notes,
      remoteData: {
        email: submission.submitterEmail,
        name: submission.submitterName,
        ...submission.payload
      },
      remoteUpdatedAt: submission.updatedAt
    });
    if (conn.provider === "google_sheets") {
      await db.updateSubmission(submission.id, {
        remoteSheetRowId: externalId,
        syncStatus: "synced",
        updatedAt: submission.updatedAt
      });
    } else {
      await db.updateSubmission(submission.id, {
        remoteNotionPageId: externalId,
        syncStatus: "synced",
        updatedAt: submission.updatedAt
      });
    }
    await db.createSyncEvent({
      connectionId: conn.id,
      formId: form.id,
      direction: "outbound_push",
      summary,
      details: { submissionId: submission.id, externalId }
    });
    await db.touchSyncConnection(conn.id);
    results.push({ provider: conn.provider, direction: "outbound_push", summary });
  }
  return results;
}
async function runTwoWaySyncForForm(params) {
  const { db, formId } = params;
  const fetcher = params.fetcher ?? fetch;
  const connections = (await db.listSyncConnections(formId)).filter((c) => c.enabled);
  const submissions = (await db.listSubmissions(formId)).filter((s) => !s.isSpam);
  const subById = new Map(submissions.map((s) => [s.id, s]));
  let pushed = 0;
  let pulled = 0;
  let conflicts = 0;
  const emittedEvents = [];
  for (const conn of connections) {
    if (conn.mode === "live_api" && conn.apiToken && conn.targetId) {
      try {
        if (conn.provider === "google_sheets") {
          const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(conn.targetId)}/values/A1:G500`;
          const res = await fetcher(url, {
            headers: { Authorization: `Bearer ${conn.apiToken}` },
            signal: AbortSignal.timeout(8e3)
          });
          if (res.ok) {
            const body = await res.json();
            for (const row of body.values ?? []) {
              const subId = row[0];
              const sub = subById.get(subId);
              if (!sub) continue;
              const remoteStatus = normalizeStatus(row[4]);
              const remoteNotes = row[5] ?? "";
              if (remoteStatus && remoteStatus !== sub.status || remoteNotes !== sub.notes) {
                await db.updateSubmission(sub.id, {
                  status: remoteStatus ?? sub.status,
                  notes: remoteNotes,
                  syncStatus: "synced"
                });
                pulled++;
                emittedEvents.push(
                  await db.createSyncEvent({
                    connectionId: conn.id,
                    formId,
                    direction: "inbound_pull",
                    summary: `Pulled Google Sheet updates for ${sub.submitterEmail || sub.id}`,
                    details: { submissionId: sub.id, status: remoteStatus, notes: remoteNotes }
                  })
                );
              }
            }
          }
        } else if (conn.provider === "notion") {
          const res = await fetcher(
            `https://api.notion.com/v1/databases/${encodeURIComponent(conn.targetId)}/query`,
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${conn.apiToken}`,
                "Notion-Version": "2022-06-28",
                "Content-Type": "application/json"
              },
              body: JSON.stringify({ page_size: 100 }),
              signal: AbortSignal.timeout(8e3)
            }
          );
          if (res.ok) {
            const body = await res.json();
            const subIdProp = conn.fieldMapping.submissionId || "Submission ID";
            const statusProp = conn.fieldMapping.status || "Status";
            const notesProp = conn.fieldMapping.notes || "Notes";
            for (const page of body.results ?? []) {
              const subId = page.properties?.[subIdProp]?.rich_text?.[0]?.plain_text;
              if (!subId) continue;
              const sub = subById.get(subId);
              if (!sub) continue;
              const rawStatus = page.properties?.[statusProp]?.select?.name ?? page.properties?.[statusProp]?.rich_text?.[0]?.plain_text;
              const remoteStatus = normalizeStatus(rawStatus);
              const remoteNotes = page.properties?.[notesProp]?.rich_text?.[0]?.plain_text ?? "";
              if (remoteStatus && remoteStatus !== sub.status || remoteNotes !== sub.notes) {
                await db.updateSubmission(sub.id, {
                  status: remoteStatus ?? sub.status,
                  notes: remoteNotes,
                  remoteNotionPageId: page.id,
                  syncStatus: "synced"
                });
                pulled++;
                emittedEvents.push(
                  await db.createSyncEvent({
                    connectionId: conn.id,
                    formId,
                    direction: "inbound_pull",
                    summary: `Pulled Notion DB edits for ${sub.submitterEmail || sub.id}`,
                    details: { submissionId: sub.id, pageId: page.id }
                  })
                );
              }
            }
          }
        }
      } catch (err) {
        emittedEvents.push(
          await db.createSyncEvent({
            connectionId: conn.id,
            formId,
            direction: "inbound_pull",
            summary: `Live API pull warning: ${err instanceof Error ? err.message : "Failed"}`
          })
        );
      }
    }
    const mirrorRows = await db.listMirrorRowsForConnection(conn.id);
    const mirrorBySubId = new Map(mirrorRows.map((m) => [m.submissionId, m]));
    for (const sub of submissions) {
      const mirror = mirrorBySubId.get(sub.id);
      if (!mirror) {
        const externalId = conn.provider === "google_sheets" ? `sheet_row_${sub.id.slice(-6)}` : `notion_page_${sub.id.slice(-6)}`;
        await db.upsertMirrorRow({
          connectionId: conn.id,
          submissionId: sub.id,
          externalRecordId: externalId,
          remoteStatus: sub.status,
          remoteNotes: sub.notes,
          remoteData: {
            email: sub.submitterEmail,
            name: sub.submitterName,
            ...sub.payload
          },
          remoteUpdatedAt: sub.updatedAt
        });
        pushed++;
        emittedEvents.push(
          await db.createSyncEvent({
            connectionId: conn.id,
            formId,
            direction: "outbound_push",
            summary: `Backfilled ${sub.submitterEmail || sub.id} to ${conn.targetName || conn.provider}`,
            details: { submissionId: sub.id, externalId }
          })
        );
        continue;
      }
      const differs = mirror.remoteStatus !== sub.status || mirror.remoteNotes !== sub.notes;
      if (!differs) continue;
      const remoteTs = new Date(mirror.remoteUpdatedAt).getTime();
      const localTs = new Date(sub.updatedAt).getTime();
      if (remoteTs > localTs) {
        await db.updateSubmission(sub.id, {
          status: mirror.remoteStatus,
          notes: mirror.remoteNotes,
          syncStatus: "synced",
          updatedAt: mirror.remoteUpdatedAt
        });
        pulled++;
        const isConflict = Math.abs(remoteTs - localTs) < 5e3 && localTs > new Date(mirror.lastPushedAt).getTime();
        if (isConflict) conflicts++;
        emittedEvents.push(
          await db.createSyncEvent({
            connectionId: conn.id,
            formId,
            direction: isConflict ? "conflict_resolved" : "inbound_pull",
            summary: `Pulled ${conn.provider === "google_sheets" ? "Google Sheet" : "Notion"} edit for ${sub.submitterEmail || sub.id}: status=${mirror.remoteStatus}`,
            details: {
              submissionId: sub.id,
              remoteStatus: mirror.remoteStatus,
              remoteNotes: mirror.remoteNotes
            }
          })
        );
      } else {
        await db.upsertMirrorRow({
          connectionId: conn.id,
          submissionId: sub.id,
          externalRecordId: mirror.externalRecordId,
          remoteStatus: sub.status,
          remoteNotes: sub.notes,
          remoteData: {
            email: sub.submitterEmail,
            name: sub.submitterName,
            ...sub.payload
          },
          remoteUpdatedAt: sub.updatedAt
        });
        pushed++;
        emittedEvents.push(
          await db.createSyncEvent({
            connectionId: conn.id,
            formId,
            direction: "outbound_push",
            summary: `Pushed FormBeam update for ${sub.submitterEmail || sub.id}: status=${sub.status}`,
            details: {
              submissionId: sub.id,
              status: sub.status,
              notes: sub.notes
            }
          })
        );
      }
    }
    await db.touchSyncConnection(conn.id);
  }
  return { pushed, pulled, conflicts, events: emittedEvents };
}

// netlify/lib/services/ingestion.ts
var MAX_FILES = 5;
var MAX_FILE_BYTES = 4 * 1024 * 1024;
async function parseFormSubmissionRequest(req) {
  const contentType = (req.headers.get("content-type") ?? "").toLowerCase();
  const fields = {};
  const files = [];
  if (contentType.includes("application/json")) {
    const raw = await req.json();
    if (typeof raw === "object" && raw !== null && !Array.isArray(raw)) {
      Object.assign(fields, raw);
    }
  } else if (contentType.includes("multipart/form-data")) {
    const formData = await req.formData();
    for (const [key, value] of formData.entries()) {
      if (typeof value === "string") {
        fields[key] = value;
      } else if (value && typeof value === "object" && "arrayBuffer" in value) {
        const fileObj = value;
        if (fileObj.size === 0 && !fileObj.name) continue;
        if (files.length >= MAX_FILES) {
          throw new Error(`Maximum ${MAX_FILES} uploaded files per submission.`);
        }
        if (fileObj.size > MAX_FILE_BYTES) {
          throw new Error(`File "${fileObj.name}" exceeds 4 MB per-file upload limit.`);
        }
        const bytes = new Uint8Array(await fileObj.arrayBuffer());
        if (bytes.byteLength > 0) {
          files.push({
            fieldName: key,
            filename: fileObj.name || "upload.bin",
            mimeType: fileObj.type || "application/octet-stream",
            bytes
          });
        }
      }
    }
  } else {
    const text = await req.text();
    const params = new URLSearchParams(text);
    for (const [key, value] of params.entries()) {
      fields[key] = value;
    }
  }
  const nextRedirect = typeof fields._next === "string" && fields._next.startsWith("http") ? fields._next : null;
  return { fields, files, nextRedirect };
}
function extractEmail(fields, preferredField) {
  const candidates = [
    preferredField,
    "email",
    "Email",
    "EMAIL",
    "e-mail",
    "contact_email"
  ];
  for (const key of candidates) {
    const val = fields[key];
    if (typeof val === "string" && val.includes("@")) {
      return val.trim();
    }
  }
  return null;
}
function extractName(fields) {
  for (const key of ["name", "Name", "full_name", "fullName"]) {
    const val = fields[key];
    if (typeof val === "string" && val.trim()) return val.trim();
  }
  const first = typeof fields.firstName === "string" ? fields.firstName.trim() : "";
  const last = typeof fields.lastName === "string" ? fields.lastName.trim() : "";
  if (first || last) return `${first} ${last}`.trim();
  return null;
}
var IngestionHttpError = class extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
};
async function ingestFormSubmission(params) {
  const { db, blobs, slug, req, baseUrl } = params;
  const form = await db.getFormBySlug(slug);
  if (!form) {
    throw new IngestionHttpError(404, `Form endpoint "/f/${slug}" not found.`);
  }
  const workspace = await db.getWorkspaceById(form.workspaceId);
  if (!workspace) {
    throw new IngestionHttpError(404, "Workspace not found.");
  }
  const originHeader = req.headers.get("origin");
  if (form.allowedOrigins && form.allowedOrigins.trim() !== "*" && originHeader) {
    const allowed = form.allowedOrigins.split(",").map((s) => s.trim()).filter(Boolean);
    if (allowed.length > 0 && !allowed.includes(originHeader)) {
      throw new IngestionHttpError(403, `Origin ${originHeader} is not allowed for this form.`);
    }
  }
  let parsed;
  try {
    parsed = await parseFormSubmissionRequest(req);
  } catch (err) {
    throw new IngestionHttpError(
      400,
      err instanceof Error ? err.message : "Invalid form submission payload"
    );
  }
  const honeypotName = form.honeypotField || "_gotcha";
  const honeypotValue = parsed.fields[honeypotName];
  const isSpam = typeof honeypotValue === "string" ? honeypotValue.trim().length > 0 : Boolean(honeypotValue);
  const storedFields = { ...parsed.fields };
  delete storedFields._next;
  const submission = await db.createSubmission({
    formId: form.id,
    workspaceId: workspace.id,
    payload: storedFields,
    submitterEmail: extractEmail(storedFields, form.leadMagnetEmailField),
    submitterName: extractName(storedFields),
    isSpam,
    sourceOrigin: originHeader,
    ipAddress: req.headers.get("x-nf-client-connection-ip") ?? req.headers.get("x-forwarded-for"),
    userAgent: req.headers.get("user-agent")
  });
  if (isSpam) {
    return {
      ok: true,
      spamFiltered: true,
      submissionId: submission.id,
      redirectUrl: parsed.nextRedirect ?? form.redirectUrl,
      leadMagnetUrl: null,
      discountCode: null,
      webhookDeliveries: [],
      syncResults: []
    };
  }
  const savedFiles = [];
  for (const file of parsed.files) {
    const safeName = file.filename.replace(/[^a-zA-Z0-9._-]/g, "_");
    const blobKey = `uploads/${form.id}/${submission.id}/${Date.now()}-${safeName}`;
    await blobs.put(blobKey, file.bytes, {
      contentType: file.mimeType,
      filename: file.filename
    });
    const record = await db.createSubmissionFile({
      submissionId: submission.id,
      formId: form.id,
      fieldName: file.fieldName,
      filename: file.filename,
      mimeType: file.mimeType,
      sizeBytes: file.bytes.byteLength,
      blobKey
    });
    savedFiles.push(record);
  }
  submission.files = savedFiles;
  const [emailDelivery, webhookDeliveries, syncResults] = await Promise.all([
    deliverLeadMagnet({
      db,
      blobs,
      form,
      workspace,
      submission,
      baseUrl,
      fetcher: params.fetcher,
      envResendApiKey: params.envResendApiKey
    }),
    dispatchWebhooks({
      db,
      form,
      submission,
      fetcher: params.fetcher
    }),
    pushSubmissionToIntegrations({
      db,
      form,
      submission,
      fetcher: params.fetcher
    })
  ]);
  return {
    ok: true,
    spamFiltered: false,
    submissionId: submission.id,
    redirectUrl: parsed.nextRedirect ?? form.redirectUrl,
    leadMagnetUrl: emailDelivery ? `${baseUrl.replace(/\/$/, "")}/d/${emailDelivery.downloadToken}` : null,
    discountCode: emailDelivery?.discountCode ?? null,
    emailDelivery,
    webhookDeliveries,
    syncResults
  };
}

// netlify/lib/app.ts
var SESSION_COOKIE = "fb_session";
function escapeHtml2(text) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function csvCell(val) {
  const s = typeof val === "string" ? val : JSON.stringify(val ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}
function getBaseUrl(req) {
  const url = new URL(req.url);
  const proto = req.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? url.host;
  return `${proto}://${host}`;
}
var EPHEMERAL_FALLBACK_SECRET = randomToken(32);
function createApp(deps) {
  const { db, blobs } = deps;
  const app = new Hono();
  const getSessionSecret = () => deps.sessionSecret || deps.getEnv("FORMBEAM_SESSION_SECRET") || EPHEMERAL_FALLBACK_SECRET;
  async function serializeWorkspace(ws) {
    const monthlyUsed = await db.getMonthlySubmissionCount(ws.id);
    return {
      id: ws.id,
      name: ws.name,
      email: ws.email,
      plan: "free",
      fromEmail: ws.fromEmail,
      hasResendKey: Boolean(ws.resendApiKey),
      isDemo: ws.isDemo,
      monthlyUsed,
      monthlyLimit: null
    };
  }
  async function resolveAuthWorkspace(req, c) {
    const rawCookie = getCookie(c, SESSION_COOKIE);
    if (!rawCookie) return null;
    const token = verifySessionCookie(rawCookie, getSessionSecret());
    if (!token) return null;
    return db.getWorkspaceBySessionToken(token);
  }
  async function setSession(req, c, workspaceId) {
    const { token } = await db.createSession(workspaceId);
    const signed = signSessionCookie(token, getSessionSecret());
    const isHttps = getBaseUrl(req).startsWith("https://");
    setCookie(c, SESSION_COOKIE, signed, {
      httpOnly: true,
      path: "/",
      sameSite: "Lax",
      secure: isHttps,
      maxAge: 30 * 24 * 60 * 60
    });
  }
  app.get("/api/health", (c) => {
    return c.json({ ok: true, service: "formbeam", timestamp: (/* @__PURE__ */ new Date()).toISOString() });
  });
  app.get("/api/auth/me", async (c) => {
    const ws = await resolveAuthWorkspace(c.req.raw, c);
    return c.json({ workspace: ws ? await serializeWorkspace(ws) : null });
  });
  app.post("/api/auth/demo", async (c) => {
    const ws = await ensureDemoWorkspace(db, blobs);
    await setSession(c.req.raw, c, ws.id);
    return c.json({ workspace: await serializeWorkspace(ws) });
  });
  app.post("/api/auth/register", async (c) => {
    const schema = z.object({
      name: z.string().min(2).max(80),
      email: z.string().email(),
      password: z.string().min(6).max(128)
    });
    const parsed = schema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, 400);
    }
    const existing = await db.getWorkspaceByEmail(parsed.data.email);
    if (existing) {
      return c.json({ error: "An account with that email already exists" }, 409);
    }
    const ws = await db.createWorkspace({
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash: hashPassword(parsed.data.password),
      plan: "free"
    });
    const defaultSlug = `contact-${randomToken(3)}`;
    await db.createForm({
      workspaceId: ws.id,
      name: "Contact Form",
      slug: defaultSlug,
      honeypotField: "_gotcha"
    });
    await setSession(c.req.raw, c, ws.id);
    return c.json({ workspace: await serializeWorkspace(ws) }, 201);
  });
  app.post("/api/auth/login", async (c) => {
    const schema = z.object({
      email: z.string().email(),
      password: z.string().min(1)
    });
    const parsed = schema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: "Invalid credentials" }, 400);
    const found = await db.getWorkspaceByEmail(parsed.data.email);
    if (!found || !verifyPassword(parsed.data.password, found.passwordHash)) {
      return c.json({ error: "Invalid email or password" }, 401);
    }
    await setSession(c.req.raw, c, found.workspace.id);
    return c.json({ workspace: await serializeWorkspace(found.workspace) });
  });
  app.post("/api/auth/logout", async (c) => {
    const rawCookie = getCookie(c, SESSION_COOKIE);
    if (rawCookie) {
      const token = verifySessionCookie(rawCookie, getSessionSecret());
      if (token) await db.deleteSession(token);
    }
    deleteCookie(c, SESSION_COOKIE, { path: "/" });
    return c.json({ ok: true });
  });
  app.patch("/api/workspace", async (c) => {
    const ws = await resolveAuthWorkspace(c.req.raw, c);
    if (!ws) return c.json({ error: "Unauthorized" }, 401);
    const schema = z.object({
      name: z.string().min(2).max(80).optional(),
      plan: z.literal("free").optional(),
      resendApiKey: z.string().nullable().optional(),
      fromEmail: z.string().nullable().optional()
    });
    const parsed = schema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: "Invalid workspace patch" }, 400);
    const updated = await db.updateWorkspace(ws.id, { ...parsed.data, plan: "free" });
    return c.json({ workspace: await serializeWorkspace(updated) });
  });
  app.get("/api/forms", async (c) => {
    const ws = await resolveAuthWorkspace(c.req.raw, c);
    if (!ws) return c.json({ error: "Unauthorized" }, 401);
    const forms = await db.listForms(ws.id);
    return c.json({ forms });
  });
  app.post("/api/forms", async (c) => {
    const ws = await resolveAuthWorkspace(c.req.raw, c);
    if (!ws) return c.json({ error: "Unauthorized" }, 401);
    const schema = z.object({
      name: z.string().min(1).max(80),
      slug: z.string().min(2).max(64).regex(/^[a-z0-9-]+$/, "Slug must contain only lowercase letters, numbers, and hyphens"),
      honeypotField: z.string().min(1).max(40).optional(),
      redirectUrl: z.string().url().nullable().optional(),
      allowedOrigins: z.string().nullable().optional(),
      leadMagnetEnabled: z.boolean().optional(),
      leadMagnetTitle: z.string().nullable().optional(),
      leadMagnetDiscountCode: z.string().nullable().optional(),
      leadMagnetEmailField: z.string().optional(),
      leadMagnetSubject: z.string().nullable().optional(),
      leadMagnetBody: z.string().nullable().optional()
    });
    const parsed = schema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) {
      return c.json({ error: parsed.error.issues[0]?.message ?? "Invalid form input" }, 400);
    }
    const existingSlug = await db.getFormBySlug(parsed.data.slug);
    if (existingSlug) {
      return c.json({ error: `Slug "${parsed.data.slug}" is already taken` }, 409);
    }
    const form = await db.createForm({
      workspaceId: ws.id,
      ...parsed.data
    });
    return c.json({ form }, 201);
  });
  app.patch("/api/forms/:id", async (c) => {
    const ws = await resolveAuthWorkspace(c.req.raw, c);
    if (!ws) return c.json({ error: "Unauthorized" }, 401);
    const form = await db.getFormById(c.req.param("id"));
    if (!form || form.workspaceId !== ws.id) return c.json({ error: "Form not found" }, 404);
    const body = await c.req.json().catch(() => ({}));
    const updated = await db.updateForm(form.id, {
      name: typeof body.name === "string" ? body.name : void 0,
      honeypotField: typeof body.honeypotField === "string" ? body.honeypotField : void 0,
      redirectUrl: body.redirectUrl === null ? null : typeof body.redirectUrl === "string" && /^https?:\/\//i.test(body.redirectUrl) ? body.redirectUrl : void 0,
      allowedOrigins: body.allowedOrigins === null || typeof body.allowedOrigins === "string" ? body.allowedOrigins : void 0,
      leadMagnetEnabled: typeof body.leadMagnetEnabled === "boolean" ? body.leadMagnetEnabled : void 0,
      leadMagnetTitle: body.leadMagnetTitle === null || typeof body.leadMagnetTitle === "string" ? body.leadMagnetTitle : void 0,
      leadMagnetDiscountCode: body.leadMagnetDiscountCode === null || typeof body.leadMagnetDiscountCode === "string" ? body.leadMagnetDiscountCode : void 0,
      leadMagnetEmailField: typeof body.leadMagnetEmailField === "string" ? body.leadMagnetEmailField : void 0,
      leadMagnetSubject: body.leadMagnetSubject === null || typeof body.leadMagnetSubject === "string" ? body.leadMagnetSubject : void 0,
      leadMagnetBody: body.leadMagnetBody === null || typeof body.leadMagnetBody === "string" ? body.leadMagnetBody : void 0
    });
    return c.json({ form: updated });
  });
  app.delete("/api/forms/:id", async (c) => {
    const ws = await resolveAuthWorkspace(c.req.raw, c);
    if (!ws) return c.json({ error: "Unauthorized" }, 401);
    const form = await db.getFormById(c.req.param("id"));
    if (!form || form.workspaceId !== ws.id) return c.json({ error: "Form not found" }, 404);
    await db.deleteForm(form.id);
    return c.json({ ok: true });
  });
  app.post("/api/forms/:id/lead-magnet-file", async (c) => {
    const ws = await resolveAuthWorkspace(c.req.raw, c);
    if (!ws) return c.json({ error: "Unauthorized" }, 401);
    const form = await db.getFormById(c.req.param("id"));
    if (!form || form.workspaceId !== ws.id) return c.json({ error: "Form not found" }, 404);
    const ct = (c.req.header("content-type") ?? "").toLowerCase();
    if (ct.includes("multipart/form-data")) {
      const fd = await c.req.formData();
      const file = fd.get("file");
      if (!file || typeof file === "string") {
        return c.json({ error: "Missing uploaded file" }, 400);
      }
      if (file.size > 4 * 1024 * 1024) {
        return c.json({ error: "File exceeds 4 MB limit" }, 400);
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      const safeName = (file.name || "lead-magnet.pdf").replace(/[^a-zA-Z0-9._-]/g, "_");
      const key2 = `lead-magnets/${ws.id}/${form.id}/${Date.now()}-${safeName}`;
      await blobs.put(key2, bytes, {
        contentType: file.type || "application/octet-stream",
        filename: file.name || safeName
      });
      const updated2 = await db.updateForm(form.id, {
        leadMagnetBlobKey: key2,
        leadMagnetFilename: file.name || safeName,
        leadMagnetMime: file.type || "application/octet-stream",
        leadMagnetEnabled: true
      });
      return c.json({ form: updated2 });
    }
    const body = await c.req.json().catch(() => ({}));
    const title = body.generateTitle || form.leadMagnetTitle || `${form.name} Playbook`;
    const lines = (body.bodyText || "Delivered directly by FormBeam.").split(/\r?\n/).filter(Boolean);
    const pdfBytes = generateLeadMagnetPdf({
      title,
      subtitle: `Official guide from ${ws.name}`,
      discountCode: body.discountCode || form.leadMagnetDiscountCode || void 0,
      lines
    });
    const filename = `${form.slug}-whitepaper.pdf`;
    const key = `lead-magnets/${ws.id}/${form.id}/${Date.now()}-${filename}`;
    await blobs.put(key, pdfBytes, { contentType: "application/pdf", filename });
    const updated = await db.updateForm(form.id, {
      leadMagnetTitle: title,
      leadMagnetBlobKey: key,
      leadMagnetFilename: filename,
      leadMagnetMime: "application/pdf",
      leadMagnetEnabled: true
    });
    return c.json({ form: updated });
  });
  app.get("/api/forms/:id/submissions", async (c) => {
    const ws = await resolveAuthWorkspace(c.req.raw, c);
    if (!ws) return c.json({ error: "Unauthorized" }, 401);
    const form = await db.getFormById(c.req.param("id"));
    if (!form || form.workspaceId !== ws.id) return c.json({ error: "Form not found" }, 404);
    const submissions = await db.listSubmissions(form.id);
    return c.json({ submissions });
  });
  app.get("/api/forms/:id/export", async (c) => {
    const ws = await resolveAuthWorkspace(c.req.raw, c);
    if (!ws) return c.json({ error: "Unauthorized" }, 401);
    const form = await db.getFormById(c.req.param("id"));
    if (!form || form.workspaceId !== ws.id) return c.json({ error: "Form not found" }, 404);
    const submissions = (await db.listSubmissions(form.id)).filter((s) => !s.isSpam);
    const format = c.req.query("format") === "csv" ? "csv" : "json";
    if (format === "json") {
      return new Response(JSON.stringify(submissions, null, 2), {
        headers: {
          "Content-Type": "application/json",
          "Content-Disposition": `attachment; filename="${form.slug}-submissions.json"`
        }
      });
    }
    const keys = /* @__PURE__ */ new Set();
    for (const s of submissions) {
      for (const k of Object.keys(s.payload)) keys.add(k);
    }
    const payloadCols = Array.from(keys);
    const header = ["id", "createdAt", "status", "notes", "email", "name", ...payloadCols];
    const rows = [header.map(csvCell).join(",")];
    for (const s of submissions) {
      rows.push(
        [
          s.id,
          s.createdAt,
          s.status,
          s.notes,
          s.submitterEmail ?? "",
          s.submitterName ?? "",
          ...payloadCols.map((k) => s.payload[k] ?? "")
        ].map(csvCell).join(",")
      );
    }
    return new Response(rows.join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${form.slug}-submissions.csv"`
      }
    });
  });
  app.patch("/api/submissions/:id", async (c) => {
    const ws = await resolveAuthWorkspace(c.req.raw, c);
    if (!ws) return c.json({ error: "Unauthorized" }, 401);
    const sub = await db.getSubmissionById(c.req.param("id"));
    if (!sub || sub.workspaceId !== ws.id) return c.json({ error: "Submission not found" }, 404);
    const schema = z.object({
      status: z.enum(["new", "qualified", "contacted", "archived"]).optional(),
      notes: z.string().max(2e3).optional()
    });
    const parsed = schema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: "Invalid submission patch" }, 400);
    const updated = await db.updateSubmission(sub.id, {
      status: parsed.data.status,
      notes: parsed.data.notes,
      syncStatus: "pending"
    });
    return c.json({ submission: updated });
  });
  app.delete("/api/submissions/:id", async (c) => {
    const ws = await resolveAuthWorkspace(c.req.raw, c);
    if (!ws) return c.json({ error: "Unauthorized" }, 401);
    const sub = await db.getSubmissionById(c.req.param("id"));
    if (!sub || sub.workspaceId !== ws.id) return c.json({ error: "Submission not found" }, 404);
    await db.deleteSubmission(sub.id);
    return c.json({ ok: true });
  });
  app.get("/api/files/:id", async (c) => {
    const ws = await resolveAuthWorkspace(c.req.raw, c);
    if (!ws) return c.json({ error: "Unauthorized" }, 401);
    const file = await db.getSubmissionFileById(c.req.param("id"));
    if (!file) return c.json({ error: "File not found" }, 404);
    const form = await db.getFormById(file.formId);
    if (!form || form.workspaceId !== ws.id) return c.json({ error: "Forbidden" }, 403);
    const blob = await blobs.get(file.blobKey);
    if (!blob) return c.json({ error: "Blob missing" }, 404);
    const bodyBuf = blob.data.buffer.slice(
      blob.data.byteOffset,
      blob.data.byteOffset + blob.data.byteLength
    );
    return new Response(bodyBuf, {
      headers: {
        "Content-Type": file.mimeType || "application/octet-stream",
        "Content-Disposition": `attachment; filename="${file.filename.replace(/"/g, "")}"`,
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "sandbox"
      }
    });
  });
  app.get("/api/forms/:id/webhooks", async (c) => {
    const ws = await resolveAuthWorkspace(c.req.raw, c);
    if (!ws) return c.json({ error: "Unauthorized" }, 401);
    const form = await db.getFormById(c.req.param("id"));
    if (!form || form.workspaceId !== ws.id) return c.json({ error: "Form not found" }, 404);
    const [webhooks, deliveries] = await Promise.all([
      db.listWebhooks(form.id),
      db.listWebhookDeliveries(form.id)
    ]);
    return c.json({ webhooks, deliveries });
  });
  app.post("/api/forms/:id/webhooks", async (c) => {
    const ws = await resolveAuthWorkspace(c.req.raw, c);
    if (!ws) return c.json({ error: "Unauthorized" }, 401);
    const form = await db.getFormById(c.req.param("id"));
    if (!form || form.workspaceId !== ws.id) return c.json({ error: "Form not found" }, 404);
    const schema = z.object({ url: z.string().url() });
    const parsed = schema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: "Valid https:// webhook URL required" }, 400);
    const parsedWebhookUrl = (() => {
      try {
        const u = new URL(parsed.data.url);
        const h = u.hostname.toLowerCase();
        const isPrivate = h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || /^(10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h);
        return (u.protocol === "https:" || u.protocol === "http:") && !isPrivate ? u : null;
      } catch {
        return null;
      }
    })();
    if (!parsedWebhookUrl) {
      return c.json({ error: "Webhook URL must target a public https:// endpoint" }, 400);
    }
    const webhook = await db.createWebhook({ formId: form.id, url: parsed.data.url });
    return c.json({ webhook }, 201);
  });
  app.delete("/api/webhooks/:id", async (c) => {
    const ws = await resolveAuthWorkspace(c.req.raw, c);
    if (!ws) return c.json({ error: "Unauthorized" }, 401);
    const wh = await db.getWebhookById(c.req.param("id"));
    if (!wh) return c.json({ error: "Not found" }, 404);
    const form = await db.getFormById(wh.formId);
    if (!form || form.workspaceId !== ws.id) return c.json({ error: "Forbidden" }, 403);
    await db.deleteWebhook(wh.id);
    return c.json({ ok: true });
  });
  app.post("/api/webhook-deliveries/:id/retry", async (c) => {
    const ws = await resolveAuthWorkspace(c.req.raw, c);
    if (!ws) return c.json({ error: "Unauthorized" }, 401);
    const delivery = await db.getWebhookDeliveryById(c.req.param("id"));
    if (!delivery) return c.json({ error: "Delivery not found" }, 404);
    const form = await db.getFormById(delivery.formId);
    if (!form || form.workspaceId !== ws.id) return c.json({ error: "Forbidden" }, 403);
    const [wh, sub] = await Promise.all([
      db.getWebhookById(delivery.webhookId),
      db.getSubmissionById(delivery.submissionId)
    ]);
    if (!wh || !sub) return c.json({ error: "Webhook or submission missing" }, 404);
    const retried = await deliverSingleWebhook({
      db,
      webhook: wh,
      formSlug: form.slug,
      submission: sub,
      fetcher: deps.fetcher
    });
    return c.json({ delivery: retried });
  });
  app.post("/api/webhook-echo/:formId", async (c) => {
    const formId = c.req.param("formId");
    const rawBody = await c.req.text();
    const signature = c.req.header("X-FormBeam-Signature") ?? "";
    const webhooks = await db.listWebhooks(formId);
    const matched = webhooks.some((w) => verifyHmacSha256(w.secret, rawBody, signature));
    return c.json({
      received: true,
      formId,
      signatureVerified: matched,
      bytes: rawBody.length
    });
  });
  app.get("/api/forms/:id/emails", async (c) => {
    const ws = await resolveAuthWorkspace(c.req.raw, c);
    if (!ws) return c.json({ error: "Unauthorized" }, 401);
    const form = await db.getFormById(c.req.param("id"));
    if (!form || form.workspaceId !== ws.id) return c.json({ error: "Form not found" }, 404);
    const emails = await db.listEmailDeliveries(form.id);
    return c.json({ emails });
  });
  app.get("/api/forms/:id/sync", async (c) => {
    const ws = await resolveAuthWorkspace(c.req.raw, c);
    if (!ws) return c.json({ error: "Unauthorized" }, 401);
    const form = await db.getFormById(c.req.param("id"));
    if (!form || form.workspaceId !== ws.id) return c.json({ error: "Form not found" }, 404);
    const [connections, mirrorRows, events] = await Promise.all([
      db.listSyncConnections(form.id),
      db.listMirrorRows(form.id),
      db.listSyncEvents(form.id)
    ]);
    return c.json({
      connections: connections.map((conn) => ({
        id: conn.id,
        formId: conn.formId,
        provider: conn.provider,
        mode: conn.mode,
        enabled: conn.enabled,
        targetId: conn.targetId,
        targetName: conn.targetName,
        hasApiToken: Boolean(conn.apiToken),
        fieldMapping: conn.fieldMapping,
        lastSyncedAt: conn.lastSyncedAt,
        createdAt: conn.createdAt
      })),
      mirrorRows,
      events
    });
  });
  app.put("/api/forms/:id/sync/:provider", async (c) => {
    const ws = await resolveAuthWorkspace(c.req.raw, c);
    if (!ws) return c.json({ error: "Unauthorized" }, 401);
    const form = await db.getFormById(c.req.param("id"));
    if (!form || form.workspaceId !== ws.id) return c.json({ error: "Form not found" }, 404);
    const provider = c.req.param("provider");
    if (provider !== "google_sheets" && provider !== "notion") {
      return c.json({ error: "Unsupported sync provider" }, 400);
    }
    const schema = z.object({
      enabled: z.boolean(),
      mode: z.enum(["sandbox", "live_api"]),
      targetId: z.string().nullable().optional(),
      targetName: z.string().nullable().optional(),
      apiToken: z.string().nullable().optional(),
      fieldMapping: z.record(z.string(), z.string()).optional()
    });
    const parsed = schema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: "Invalid sync config" }, 400);
    const conn = await db.upsertSyncConnection({
      formId: form.id,
      provider,
      enabled: parsed.data.enabled,
      mode: parsed.data.mode,
      targetId: parsed.data.targetId,
      targetName: parsed.data.targetName,
      apiToken: parsed.data.apiToken,
      fieldMapping: parsed.data.fieldMapping
    });
    return c.json({
      connection: {
        ...conn,
        apiToken: void 0,
        hasApiToken: Boolean(conn.apiToken)
      }
    });
  });
  app.patch("/api/sync-mirror/:rowId", async (c) => {
    const ws = await resolveAuthWorkspace(c.req.raw, c);
    if (!ws) return c.json({ error: "Unauthorized" }, 401);
    const rowId = c.req.param("rowId");
    const owner = await db.getMirrorRowOwnerWorkspace(rowId);
    if (!owner || owner.workspaceId !== ws.id) return c.json({ error: "Mirror row not found" }, 404);
    const schema = z.object({
      remoteStatus: z.enum(["new", "qualified", "contacted", "archived"]).optional(),
      remoteNotes: z.string().max(2e3).optional()
    });
    const parsed = schema.safeParse(await c.req.json().catch(() => ({})));
    if (!parsed.success) return c.json({ error: "Invalid mirror update" }, 400);
    const row = await db.updateMirrorRow(rowId, parsed.data);
    return c.json({ row });
  });
  app.post("/api/forms/:id/sync/run", async (c) => {
    const ws = await resolveAuthWorkspace(c.req.raw, c);
    if (!ws) return c.json({ error: "Unauthorized" }, 401);
    const form = await db.getFormById(c.req.param("id"));
    if (!form || form.workspaceId !== ws.id) return c.json({ error: "Form not found" }, 404);
    const result = await runTwoWaySyncForForm({
      db,
      formId: form.id,
      fetcher: deps.fetcher
    });
    return c.json(result);
  });
  app.get("/d/:token", async (c) => {
    const delivery = await db.getEmailDeliveryByToken(c.req.param("token"));
    if (!delivery) return c.text("Download link expired or invalid", 404);
    const form = await db.getFormById(delivery.formId);
    if (!form || !form.leadMagnetBlobKey) return c.text("Asset not found", 404);
    const blob = await blobs.get(form.leadMagnetBlobKey);
    if (!blob) return c.text("Stored file missing", 404);
    const bodyBuf = blob.data.buffer.slice(
      blob.data.byteOffset,
      blob.data.byteOffset + blob.data.byteLength
    );
    const fname = (delivery.attachmentFilename || form.leadMagnetFilename || "lead-magnet.pdf").replace(/["\r\n]/g, "");
    return new Response(bodyBuf, {
      status: 200,
      headers: {
        "Content-Type": form.leadMagnetMime || blob.metadata.contentType || "application/pdf",
        "Content-Disposition": `attachment; filename="${fname}"`,
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "sandbox",
        "Access-Control-Allow-Origin": "*"
      }
    });
  });
  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Accept, X-Requested-With"
  };
  app.options("/f/:slug", (c) => {
    return new Response(null, { status: 204, headers: corsHeaders });
  });
  app.get("/f/:slug", async (c) => {
    const slug = c.req.param("slug");
    if (slug === "ebook-download" || slug === "agency-intake" || slug === "astro-waitlist") {
      await ensureDemoWorkspace(db, blobs);
    }
    const form = await db.getFormBySlug(slug);
    if (!form) return c.json({ ok: false, error: "Endpoint not found" }, 404, corsHeaders);
    return c.json(
      {
        ok: true,
        endpoint: `/f/${form.slug}`,
        method: "POST",
        accepts: ["application/json", "application/x-www-form-urlencoded", "multipart/form-data"],
        honeypotField: form.honeypotField,
        leadMagnetEnabled: form.leadMagnetEnabled
      },
      200,
      corsHeaders
    );
  });
  app.post("/f/:slug", async (c) => {
    const slug = c.req.param("slug");
    if (slug === "ebook-download" || slug === "agency-intake" || slug === "astro-waitlist") {
      const existing = await db.getFormBySlug(slug);
      if (!existing) await ensureDemoWorkspace(db, blobs);
    }
    const baseUrl = getBaseUrl(c.req.raw);
    const accept = (c.req.header("accept") ?? "").toLowerCase();
    const ct = (c.req.header("content-type") ?? "").toLowerCase();
    const wantsJson = accept.includes("application/json") || ct.includes("application/json") || c.req.header("x-requested-with") === "XMLHttpRequest";
    try {
      const result = await ingestFormSubmission({
        db,
        blobs,
        slug,
        req: c.req.raw,
        baseUrl,
        fetcher: deps.fetcher,
        envResendApiKey: deps.getEnv("RESEND_API_KEY")
      });
      if (wantsJson) {
        return c.json(
          {
            ok: true,
            submissionId: result.submissionId,
            spamFiltered: result.spamFiltered,
            leadMagnetUrl: result.leadMagnetUrl,
            discountCode: result.discountCode,
            webhookDeliveries: result.webhookDeliveries.map((w) => ({
              url: w.requestUrl,
              status: w.status,
              responseStatus: w.responseStatus,
              signature: w.signature
            })),
            syncResults: result.syncResults
          },
          result.spamFiltered ? 200 : 201,
          corsHeaders
        );
      }
      if (result.redirectUrl && /^https?:\/\//i.test(result.redirectUrl)) {
        return new Response(null, {
          status: 303,
          headers: { ...corsHeaders, Location: result.redirectUrl }
        });
      }
      const html = `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Submission Received \u2014 FormBeam</title>
<style>body{font-family:system-ui,sans-serif;background:#f8fafc;color:#0f172a;display:grid;place-items:center;min-height:100vh;margin:0;padding:16px}
.card{background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:32px;max-width:460px;width:100%;box-shadow:0 10px 25px rgba(15,23,42,.06)}
.btn{display:inline-block;margin-top:16px;background:#3730a3;color:#fff;text-decoration:none;padding:10px 18px;border-radius:10px;font-weight:600;font-size:14px}
.code{background:#eef2ff;color:#312e81;padding:4px 8px;border-radius:6px;font-family:monospace;font-weight:700}</style>
</head><body><div class="card">
<h1 style="margin:0 0 8px;font-size:22px">Message received</h1>
<p style="margin:0;color:#475569;font-size:14px">Thanks! Your message was saved cleanly by FormBeam.</p>
${result.leadMagnetUrl ? `<div style="margin-top:20px;padding-top:16px;border-top:1px solid #e2e8f0">
<p style="margin:0 0 8px;font-size:14px;font-weight:600">Your download is ready:</p>
${result.discountCode ? `<p style="margin:0 0 8px;font-size:13px">Promo code: <span class="code">${escapeHtml2(result.discountCode)}</span></p>` : ""}
<a class="btn" href="${escapeHtml2(result.leadMagnetUrl)}">Download PDF</a></div>` : ""}
<p style="margin-top:20px"><a href="/" style="font-size:13px;color:#3730a3;text-decoration:none">Back to FormBeam</a></p>
</div></body></html>`;
      return new Response(html, {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "text/html; charset=utf-8" }
      });
    } catch (err) {
      if (err instanceof IngestionHttpError) {
        if (wantsJson) {
          return c.json({ ok: false, error: err.message }, err.status, corsHeaders);
        }
        return new Response(`<h1>Error ${err.status}</h1><p>${escapeHtml2(err.message)}</p>`, {
          status: err.status,
          headers: { ...corsHeaders, "Content-Type": "text/html; charset=utf-8" }
        });
      }
      const message = err instanceof Error ? err.message : "Internal Server Error";
      return c.json({ ok: false, error: message }, 500, corsHeaders);
    }
  });
  return app;
}

// netlify/lib/storage.ts
import { getDeployStore, getStore } from "@netlify/blobs";
function createMemoryBlobStorage() {
  const map = /* @__PURE__ */ new Map();
  return {
    async put(key, data, metadata) {
      map.set(key, { data: new Uint8Array(data), metadata: { ...metadata } });
    },
    async get(key) {
      const item = map.get(key);
      if (!item) return null;
      return { data: new Uint8Array(item.data), metadata: { ...item.metadata } };
    },
    async delete(key) {
      map.delete(key);
    }
  };
}

// api/index.ts
var appPromise = null;
async function initDb() {
  const dbUrl = process.env.DATABASE_URL?.trim() || process.env.NETLIFY_DATABASE_URL?.trim();
  if (dbUrl) {
    const pool = new Pool({ connectionString: dbUrl });
    return createFormBeamDb(pool);
  }
  const pglite = new PGlite();
  const migrationSql = readFileSync(
    resolve(process.cwd(), "netlify/database/migrations/20261111153000_init.sql"),
    "utf8"
  );
  await pglite.exec(migrationSql);
  const adapter = {
    async query(text, values) {
      const res = await pglite.query(text, values);
      return { rows: res.rows };
    }
  };
  return createFormBeamDb(adapter);
}
function getApp() {
  if (!appPromise) {
    appPromise = initDb().then(
      (db) => createApp({
        db,
        blobs: createMemoryBlobStorage(),
        getEnv: (k) => process.env[k]
      })
    );
  }
  return appPromise;
}
async function dispatch(req) {
  const app = await getApp();
  const url = new URL(req.url);
  const rewrittenPath = url.searchParams.get("__path");
  if (rewrittenPath && (url.pathname === "/api/index" || url.pathname === "/api/vercel" || url.pathname === "/api")) {
    url.pathname = rewrittenPath.startsWith("/") ? rewrittenPath : `/${rewrittenPath}`;
    url.searchParams.delete("__path");
    const forwarded = new Request(url.toString(), {
      method: req.method,
      headers: req.headers,
      body: req.method === "GET" || req.method === "HEAD" ? void 0 : req.body,
      // @ts-expect-error Node 24 duplex streaming option when body is a stream
      duplex: "half"
    });
    return app.fetch(forwarded);
  }
  return app.fetch(req);
}
async function GET(req) {
  return dispatch(req);
}
async function POST(req) {
  return dispatch(req);
}
async function PATCH(req) {
  return dispatch(req);
}
async function PUT(req) {
  return dispatch(req);
}
async function DELETE(req) {
  return dispatch(req);
}
async function OPTIONS(req) {
  return dispatch(req);
}
export {
  DELETE,
  GET,
  OPTIONS,
  PATCH,
  POST,
  PUT
};
