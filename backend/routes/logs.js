const express = require('express');
const router = express.Router();
const Log = require('../models/Log');

// @route   POST /api/logs/bulk
// @desc    Bulk upload logs (up to 10,000 logs)
router.post('/bulk', async (req, res) => {
  try {
    const logs = req.body;

    if (!Array.isArray(logs)) {
      return res.status(400).json({ success: false, error: 'Payload must be a JSON array of logs.' });
    }

    if (logs.length > 10000) {
      return res.status(400).json({ success: false, error: 'Bulk upload is limited to a maximum of 10,000 logs per request.' });
    }

    if (logs.length === 0) {
      return res.status(400).json({ success: false, error: 'Log list is empty.' });
    }

    const validLogs = [];
    const validationErrors = [];

    // Validation Loop
    logs.forEach((log, index) => {
      const errors = [];
      
      if (!log.actor || typeof log.actor !== 'string' || log.actor.trim() === '') {
        errors.push('actor is required and must be a non-empty string');
      }
      if (!log.action || typeof log.action !== 'string' || log.action.trim() === '') {
        errors.push('action is required and must be a non-empty string');
      }
      if (!log.severity || !['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(log.severity)) {
        errors.push('severity is required and must be one of: LOW, MEDIUM, HIGH, CRITICAL');
      }
      if (!log.status || !['Unresolved', 'Resolved', 'InProgress'].includes(log.status)) {
        errors.push('status is required and must be one of: Unresolved, Resolved, InProgress');
      }
      if (!log.timestamp) {
        errors.push('timestamp is required');
      } else {
        const parsedDate = new Date(log.timestamp);
        if (isNaN(parsedDate.getTime())) {
          errors.push('timestamp must be a valid ISO date');
        } else {
          // Normalize to Date object
          log.timestamp = parsedDate;
        }
      }

      if (errors.length > 0) {
        validationErrors.push({ index, log, errors });
      } else {
        validLogs.push(log);
      }
    });

    let insertedCount = 0;
    const writeErrors = [];

    if (validLogs.length > 0) {
      try {
        const result = await Log.insertMany(validLogs, { ordered: false });
        insertedCount = result.length;
      } catch (error) {
        if (error.name === 'MongoBulkWriteError' || error.writeErrors) {
          // Some documents were inserted, some failed
          insertedCount = error.insertedDocs ? error.insertedDocs.length : (validLogs.length - error.writeErrors.length);
          error.writeErrors.forEach(we => {
            writeErrors.push({
              index: we.index,
              errmsg: we.errmsg,
              op: we.op
            });
          });
        } else {
          // Other unexpected database error
          throw error;
        }
      }
    }

    const totalFailed = validationErrors.length + writeErrors.length;

    res.json({
      success: true,
      summary: {
        totalReceived: logs.length,
        insertedCount,
        failedCount: totalFailed,
        validationFailedCount: validationErrors.length,
        databaseFailedCount: writeErrors.length
      },
      errors: {
        validationErrors,
        databaseErrors: writeErrors
      }
    });

  } catch (error) {
    console.error('Error during bulk upload:', error);
    res.status(500).json({ success: false, error: 'Internal Server Error during bulk upload.' });
  }
});

// @route   GET /api/logs
// @desc    List logs with filtering, searching, sorting, and pagination
router.get('/', async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      sortBy = 'timestamp',
      sortOrder = 'desc',
      search,
      severity,
      status,
      actor,
      action,
      region,
      resourceType
    } = req.query;

    const filter = {};

    // Exact matches for Enums
    if (severity) filter.severity = severity;
    if (status) filter.status = status;

    // Case-insensitive regex matches for user input fields
    if (actor) filter.actor = { $regex: actor, $options: 'i' };
    if (action) filter.action = { $regex: action, $options: 'i' };
    if (region) filter.region = { $regex: region, $options: 'i' };
    if (resourceType) filter.resourceType = { $regex: resourceType, $options: 'i' };

    // Global text search across actor, action, resource
    if (search && search.trim() !== '') {
      const searchRegex = { $regex: search.trim(), $options: 'i' };
      filter.$or = [
        { actor: searchRegex },
        { action: searchRegex },
        { resource: searchRegex }
      ];
    }

    const parsedPage = Math.max(1, parseInt(page));
    const parsedLimit = Math.max(1, Math.min(100, parseInt(limit))); // cap limit to 100 per page for safety
    const skip = (parsedPage - 1) * parsedLimit;

    // Dynamic sort object
    const sort = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const [logs, total] = await Promise.all([
      Log.find(filter).sort(sort).skip(skip).limit(parsedLimit).exec(),
      Log.countDocuments(filter).exec()
    ]);

    res.json({
      success: true,
      data: logs,
      pagination: {
        page: parsedPage,
        limit: parsedLimit,
        total,
        totalPages: Math.ceil(total / parsedLimit)
      }
    });

  } catch (error) {
    console.error('Error fetching logs:', error);
    res.status(500).json({ success: false, error: 'Internal Server Error while fetching logs.' });
  }
});

// @route   GET /api/logs/metadata
// @desc    Fetch metadata including distinct filter options & high-level stats
router.get('/metadata', async (req, res) => {
  try {
    // Run distinct queries in parallel to populate frontend filter dropdowns
    const [actors, actions, regions, resourceTypes, severityStats, statusStats, totalCount] = await Promise.all([
      Log.distinct('actor'),
      Log.distinct('action'),
      Log.distinct('region'),
      Log.distinct('resourceType'),
      // Simple aggregations for stats cards
      Log.aggregate([{ $group: { _id: '$severity', count: { $sum: 1 } } }]),
      Log.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Log.countDocuments({})
    ]);

    const severities = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
    const statuses = ['Unresolved', 'Resolved', 'InProgress'];

    // Map aggregation stats to object
    const severityCounts = { LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 };
    severityStats.forEach(item => {
      if (item._id) severityCounts[item._id] = item.count;
    });

    const statusCounts = { Unresolved: 0, Resolved: 0, InProgress: 0 };
    statusStats.forEach(item => {
      if (item._id) statusCounts[item._id] = item.count;
    });

    // Correctly query the entire database for 24-hour log counts
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const sparklineLogs = await Log.find({ timestamp: { $gte: twentyFourHoursAgo } }).select('timestamp').exec();

    const sparklineBins = Array(12).fill(0);
    const nowMs = Date.now();
    sparklineLogs.forEach(log => {
      const logMs = new Date(log.timestamp).getTime();
      const hourDiff = (nowMs - logMs) / (1000 * 60 * 60);
      if (hourDiff >= 0 && hourDiff < 24) {
        const binIdx = Math.min(11, Math.floor(hourDiff / 2));
        sparklineBins[11 - binIdx]++; // oldest (left) to newest (right)
      }
    });

    res.json({
      success: true,
      filterOptions: {
        severities,
        statuses,
        actors: actors.filter(Boolean).sort(),
        actions: actions.filter(Boolean).sort(),
        regions: regions.filter(Boolean).sort(),
        resourceTypes: resourceTypes.filter(Boolean).sort()
      },
      stats: {
        totalLogs: totalCount,
        severityCounts,
        statusCounts,
        sparklineBins
      }
    });

  } catch (error) {
    console.error('Error fetching metadata:', error);
    res.status(500).json({ success: false, error: 'Internal Server Error while fetching metadata.' });
  }
});

module.exports = router;
