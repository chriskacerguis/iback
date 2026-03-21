const cron = require('node-cron');
const ScheduleModel = require('../models/schedule');
const BackupRunModel = require('../models/backupRun');
const backupEngine = require('./backup');

class Scheduler {
  constructor() {
    this.jobs = new Map();
  }

  start() {
    console.log('[Scheduler] Starting...');
    this.refresh();

    // Refresh schedules every 5 minutes to pick up changes
    this._refreshInterval = setInterval(() => this.refresh(), 5 * 60 * 1000);
  }

  stop() {
    for (const [id, job] of this.jobs) {
      job.stop();
    }
    this.jobs.clear();
    if (this._refreshInterval) {
      clearInterval(this._refreshInterval);
    }
    console.log('[Scheduler] Stopped');
  }

  refresh() {
    const schedules = ScheduleModel.findEnabled();
    const activeIds = new Set(schedules.map(s => s.id));

    // Remove jobs that are no longer active
    for (const [id, job] of this.jobs) {
      if (!activeIds.has(id)) {
        job.stop();
        this.jobs.delete(id);
        console.log(`[Scheduler] Removed schedule ${id}`);
      }
    }

    // Add/update jobs
    for (const schedule of schedules) {
      if (this.jobs.has(schedule.id)) continue; // Already running

      if (!cron.validate(schedule.cron_expression)) {
        console.error(`[Scheduler] Invalid cron for schedule ${schedule.id}: ${schedule.cron_expression}`);
        continue;
      }

      const job = cron.schedule(schedule.cron_expression, () => {
        this._executeBackup(schedule);
      });

      this.jobs.set(schedule.id, job);
      console.log(`[Scheduler] Scheduled ${schedule.id} (${schedule.account_name} → ${schedule.storage_name}) at "${schedule.cron_expression}"`);
    }
  }

  async _executeBackup(schedule) {
    console.log(`[Scheduler] Running backup for schedule ${schedule.id}: ${schedule.account_name}`);
    try {
      const run = await backupEngine.runBackup(
        schedule.account_id,
        schedule.storage_id,
        schedule.id
      );
      console.log(`[Scheduler] Backup completed for schedule ${schedule.id}: ${run.backed_up_messages} messages`);

      // Enforce retention
      this._enforceRetention(schedule);
    } catch (err) {
      console.error(`[Scheduler] Backup failed for schedule ${schedule.id}:`, err.message);
    }
  }

  _enforceRetention(schedule) {
    try {
      const runs = BackupRunModel.findByAccountId(schedule.account_id, 1000);
      const completedRuns = runs.filter(r => r.status === 'completed' && r.storage_id === schedule.storage_id);

      if (completedRuns.length > schedule.retention_count) {
        const toDelete = completedRuns.slice(schedule.retention_count);
        for (const run of toDelete) {
          console.log(`[Scheduler] Retention cleanup: removing version ${run.version_id}`);
          // Note: actual storage cleanup would need the storage provider
          // For now, just mark the database record
        }
      }
    } catch (err) {
      console.error(`[Scheduler] Retention enforcement failed:`, err.message);
    }
  }
}

module.exports = new Scheduler();
