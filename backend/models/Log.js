const mongoose = require('mongoose');

const logSchema = new mongoose.Schema({
  actor: { type: String, required: true },
  role: { type: String },
  action: { type: String, required: true },
  resource: { type: String },
  resourceType: { type: String },
  ipAddress: { type: String },
  region: { type: String },
  severity: { 
    type: String, 
    enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'], 
    required: true 
  },
  status: { 
    type: String, 
    enum: ['Unresolved', 'Resolved', 'InProgress'], 
    required: true 
  },
  timestamp: { type: Date, required: true },
});

// Single-field indexes for Mongoose
logSchema.index({ severity: 1 });
logSchema.index({ status: 1 });
logSchema.index({ actor: 1 });
logSchema.index({ action: 1 });
logSchema.index({ timestamp: -1 });
logSchema.index({ actor: 'text', action: 'text', resource: 'text' });

const MongooseLog = mongoose.model('Log', logSchema);

// --- In-Memory Mock Database ---
let inMemoryLogs = [];

function filterInMemory(logs, filter) {
  return logs.filter(log => {
    // Exact matches
    if (filter.severity && log.severity !== filter.severity) return false;
    if (filter.status && log.status !== filter.status) return false;

    // Regex matches
    for (const key of ['actor', 'action', 'region', 'resourceType']) {
      if (filter[key] && filter[key].$regex) {
        const regex = new RegExp(filter[key].$regex, filter[key].$options || 'i');
        if (!regex.test(log[key] || '')) return false;
      } else if (filter[key] && typeof filter[key] === 'string') {
        if (log[key] !== filter[key]) return false;
      }
    }

    // $or search
    if (filter.$or) {
      const matchOr = filter.$or.some(orFilter => {
        const field = Object.keys(orFilter)[0];
        const cond = orFilter[field];
        const regex = new RegExp(cond.$regex, cond.$options || 'i');
        return regex.test(log[field] || '');
      });
      if (!matchOr) return false;
    }

    return true;
  });
}

const MockLog = {
  isMock: true,

  async insertMany(docs, options) {
    const inserted = docs.map(doc => {
      const newDoc = {
        _id: doc._id || Math.random().toString(36).substring(2, 9),
        ...doc,
        timestamp: doc.timestamp instanceof Date ? doc.timestamp : new Date(doc.timestamp)
      };
      inMemoryLogs.push(newDoc);
      return newDoc;
    });
    return inserted;
  },

  find(filter) {
    let currentLogs = filterInMemory(inMemoryLogs, filter);
    
    const query = {
      sort(sortObj) {
        const field = Object.keys(sortObj)[0];
        const order = sortObj[field];
        currentLogs.sort((a, b) => {
          let valA = a[field];
          let valB = b[field];
          if (valA instanceof Date) valA = valA.getTime();
          if (valB instanceof Date) valB = valB.getTime();
          
          if (valA < valB) return order === 1 ? -1 : 1;
          if (valA > valB) return order === 1 ? 1 : -1;
          return 0;
        });
        return this;
      },
      skip(skipNum) {
        currentLogs = currentLogs.slice(skipNum);
        return this;
      },
      limit(limitNum) {
        currentLogs = currentLogs.slice(0, limitNum);
        return this;
      },
      select(fields) {
        return this;
      },
      async exec() {
        return currentLogs;
      },
      // Make query thenable (so we can await Log.find(...) directly without calling exec)
      then(resolve, reject) {
        return this.exec().then(resolve, reject);
      }
    };
    return query;
  },

  countDocuments(filter) {
    const count = filterInMemory(inMemoryLogs, filter).length;
    return {
      async exec() {
        return count;
      },
      then(resolve, reject) {
        return this.exec().then(resolve, reject);
      }
    };
  },

  async distinct(field) {
    const set = new Set();
    inMemoryLogs.forEach(log => {
      if (log[field]) set.add(log[field]);
    });
    return Array.from(set).sort();
  },

  async aggregate(pipeline) {
    const groupStage = pipeline.find(stage => stage.$group);
    if (!groupStage) return [];
    
    const groupField = groupStage.$group._id; 
    const fieldName = groupField.substring(1); 

    const counts = {};
    inMemoryLogs.forEach(log => {
      const val = log[fieldName] || null;
      counts[val] = (counts[val] || 0) + 1;
    });

    return Object.keys(counts).map(key => ({
      _id: key === 'null' ? null : key,
      count: counts[key]
    }));
  }
};
let useMock = false;

// Transparent Proxy mapping targeting MongooseLog (which is constructible)
const LogProxy = new Proxy(MongooseLog, {
  get(target, prop) {
    if (prop === 'setUseMock') {
      return (val) => { useMock = val; };
    }
    if (prop === 'getUseMock') {
      return () => useMock;
    }
    const activeModel = useMock ? MockLog : target;
    const value = activeModel[prop];
    if (typeof value === 'function') {
      return value.bind(activeModel);
    }
    return value;
  }
});

module.exports = LogProxy;
