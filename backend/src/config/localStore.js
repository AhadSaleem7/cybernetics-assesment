const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_FILE = path.resolve(__dirname, '../../.local-data.json');

const clone = (val) => (val === undefined ? undefined : JSON.parse(JSON.stringify(val)));

class LocalStore {
  constructor() {
    this.items = new Map();
    this.s3Objects = new Map();
    this.cognitoUsers = new Map();
    this.sentEmails = [];
    this.persistEnabled = process.env.NODE_ENV !== 'test';
    if (this.persistEnabled) {
      this._loadFromDisk();
    }
  }

  _key(pk, sk) {
    return `${pk}::${sk}`;
  }

  _loadFromDisk() {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
        if (Array.isArray(raw.items)) {
          for (const item of raw.items) {
            this.items.set(this._key(item.PK, item.SK), item);
          }
        }
        if (Array.isArray(raw.cognitoUsers)) {
          for (const u of raw.cognitoUsers) {
            this.cognitoUsers.set(u.email, u);
          }
        }
      }
    } catch {
      // Ignore corrupt local cache and start clean
    }
  }

  _saveToDisk() {
    if (!this.persistEnabled) return;
    try {
      fs.writeFileSync(
        DATA_FILE,
        JSON.stringify({
          items: Array.from(this.items.values()),
          cognitoUsers: Array.from(this.cognitoUsers.values()),
        }),
        'utf8'
      );
    } catch {
      // Best-effort local persistence
    }
  }

  reset() {
    this.items.clear();
    this.s3Objects.clear();
    this.cognitoUsers.clear();
    this.sentEmails = [];
    if (this.persistEnabled && fs.existsSync(DATA_FILE)) {
      fs.unlinkSync(DATA_FILE);
    }
  }

  async sendDynamo(command) {
    const name = command.constructor.name;
    const input = command.input || {};

    if (name === 'PutCommand') {
      const item = clone(input.Item);
      this.items.set(this._key(item.PK, item.SK), item);
      this._saveToDisk();
      return {};
    }

    if (name === 'GetCommand') {
      const item = this.items.get(this._key(input.Key.PK, input.Key.SK));
      return { Item: item ? clone(item) : undefined };
    }

    if (name === 'DeleteCommand') {
      this.items.delete(this._key(input.Key.PK, input.Key.SK));
      this._saveToDisk();
      return {};
    }

    if (name === 'BatchWriteCommand') {
      const requests = Object.values(input.RequestItems || {}).flat();
      for (const req of requests) {
        if (req.PutRequest) {
          const item = clone(req.PutRequest.Item);
          this.items.set(this._key(item.PK, item.SK), item);
        } else if (req.DeleteRequest) {
          this.items.delete(this._key(req.DeleteRequest.Key.PK, req.DeleteRequest.Key.SK));
        }
      }
      this._saveToDisk();
      return { UnprocessedItems: {} };
    }

    if (name === 'UpdateCommand') {
      const key = this._key(input.Key.PK, input.Key.SK);
      const existing = this.items.get(key) || { ...input.Key };
      const names = input.ExpressionAttributeNames || {};
      const values = input.ExpressionAttributeValues || {};
      const expr = (input.UpdateExpression || '').replace(/^SET\s+/i, '');
      const assignments = expr.split(',').map((s) => s.trim()).filter(Boolean);
      for (const assign of assignments) {
        const [rawAttr, rawVal] = assign.split('=').map((s) => s.trim());
        const attrName = names[rawAttr] || rawAttr;
        existing[attrName] = values[rawVal];
      }
      this.items.set(key, existing);
      this._saveToDisk();
      return { Attributes: clone(existing) };
    }

    if (name === 'QueryCommand') {
      const values = input.ExpressionAttributeValues || {};
      const names = input.ExpressionAttributeNames || {};
      const isGsi1 = input.IndexName === 'GSI1';
      let results = Array.from(this.items.values());

      if (isGsi1) {
        const pkVal = values[':gsi1pk'] || values[':pk'];
        results = results.filter((it) => it.GSI1PK === pkVal);
        if (values[':gsi1skPrefix']) {
          results = results.filter((it) => String(it.GSI1SK || '').startsWith(values[':gsi1skPrefix']));
        }
      } else {
        const pkVal = values[':pk'];
        results = results.filter((it) => it.PK === pkVal);
        if (values[':skPrefix']) {
          results = results.filter((it) => String(it.SK || '').startsWith(values[':skPrefix']));
        }
      }

      if (input.FilterExpression && values) {
        results = results.filter((it) => {
          for (const [k, v] of Object.entries(values)) {
            if (k === ':pk' || k === ':gsi1pk' || k === ':skPrefix' || k === ':gsi1skPrefix') continue;
            const fieldMatch = Object.entries(names).find(([alias]) =>
              input.FilterExpression.includes(`${alias} = ${k}`)
            );
            if (fieldMatch && it[fieldMatch[1]] !== v) return false;
          }
          return true;
        });
      }

      const sortField = isGsi1 ? 'GSI1SK' : 'SK';
      results.sort((a, b) => String(a[sortField] || '').localeCompare(String(b[sortField] || '')));
      if (input.ScanIndexForward === false) {
        results.reverse();
      }

      if (input.Limit && results.length > input.Limit) {
        results = results.slice(0, input.Limit);
      }
      return { Items: results.map((r) => clone(r)), Count: results.length };
    }

    if (name === 'ScanCommand') {
      const results = Array.from(this.items.values());
      return { Items: results.map((r) => clone(r)), Count: results.length };
    }

    throw new Error(`Unsupported local DynamoDB command: ${name}`);
  }

  putS3Object(key, buffer, contentType) {
    this.s3Objects.set(key, { buffer, contentType, uploadedAt: new Date().toISOString() });
    return { ETag: crypto.createHash('md5').update(buffer).digest('hex') };
  }

  getS3Object(key) {
    return this.s3Objects.get(key) || null;
  }
}

module.exports = new LocalStore();
