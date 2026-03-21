const fs = require('fs');
const path = require('path');

class LocalStorageProvider {
  constructor(config) {
    this.basePath = config.path;
    if (!this.basePath) throw new Error('Local storage requires a "path" in config');
  }

  _resolvePath(filePath) {
    const resolved = path.resolve(this.basePath, filePath);
    if (!resolved.startsWith(path.resolve(this.basePath))) {
      throw new Error('Path traversal detected');
    }
    return resolved;
  }

  async writeFile(filePath, data) {
    const fullPath = this._resolvePath(filePath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, data);
  }

  async readFile(filePath) {
    const fullPath = this._resolvePath(filePath);
    return fs.readFileSync(fullPath);
  }

  async listVersions(prefix) {
    const fullPath = this._resolvePath(prefix);
    if (!fs.existsSync(fullPath)) return [];
    return fs.readdirSync(fullPath).filter(f => {
      return fs.statSync(path.join(fullPath, f)).isDirectory();
    }).sort().reverse();
  }

  async listFiles(prefix) {
    const fullPath = this._resolvePath(prefix);
    if (!fs.existsSync(fullPath)) return [];
    const results = [];
    const walk = (dir, rel) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const entryRel = rel ? `${rel}/${entry.name}` : entry.name;
        if (entry.isDirectory()) {
          walk(path.join(dir, entry.name), entryRel);
        } else {
          results.push(entryRel);
        }
      }
    };
    walk(fullPath, '');
    return results;
  }

  async deleteVersion(prefix, versionId) {
    const fullPath = this._resolvePath(path.join(prefix, versionId));
    if (fs.existsSync(fullPath)) {
      fs.rmSync(fullPath, { recursive: true });
    }
  }

  async test() {
    const testPath = this._resolvePath('.iback-test');
    fs.writeFileSync(testPath, 'ok');
    fs.unlinkSync(testPath);
    return true;
  }
}

module.exports = LocalStorageProvider;
