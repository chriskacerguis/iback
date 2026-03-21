const {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  DeleteObjectsCommand,
} = require('@aws-sdk/client-s3');

class S3StorageProvider {
  constructor(config) {
    this.bucket = config.bucket;
    this.prefix = config.prefix || '';
    if (!this.bucket) throw new Error('S3 storage requires a "bucket" in config');

    const clientConfig = { region: config.region || 'us-east-1' };
    if (config.endpoint) clientConfig.endpoint = config.endpoint;
    if (config.accessKeyId && config.secretAccessKey) {
      clientConfig.credentials = {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      };
    }
    if (config.forcePathStyle) clientConfig.forcePathStyle = true;

    this.client = new S3Client(clientConfig);
  }

  _key(filePath) {
    return this.prefix ? `${this.prefix}/${filePath}` : filePath;
  }

  async writeFile(filePath, data) {
    await this.client.send(new PutObjectCommand({
      Bucket: this.bucket,
      Key: this._key(filePath),
      Body: data,
    }));
  }

  async readFile(filePath) {
    const resp = await this.client.send(new GetObjectCommand({
      Bucket: this.bucket,
      Key: this._key(filePath),
    }));
    const chunks = [];
    for await (const chunk of resp.Body) {
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  }

  async listVersions(prefix) {
    const fullPrefix = this._key(prefix + '/');
    const resp = await this.client.send(new ListObjectsV2Command({
      Bucket: this.bucket,
      Prefix: fullPrefix,
      Delimiter: '/',
    }));

    if (!resp.CommonPrefixes) return [];
    return resp.CommonPrefixes
      .map(cp => cp.Prefix.replace(fullPrefix, '').replace(/\/$/, ''))
      .filter(Boolean)
      .sort()
      .reverse();
  }

  async listFiles(prefix) {
    const fullPrefix = this._key(prefix + '/');
    const results = [];
    let continuationToken;
    do {
      const resp = await this.client.send(new ListObjectsV2Command({
        Bucket: this.bucket,
        Prefix: fullPrefix,
        ContinuationToken: continuationToken,
      }));
      if (resp.Contents) {
        for (const obj of resp.Contents) {
          results.push(obj.Key.replace(fullPrefix, ''));
        }
      }
      continuationToken = resp.IsTruncated ? resp.NextContinuationToken : undefined;
    } while (continuationToken);
    return results;
  }

  async deleteVersion(prefix, versionId) {
    const fullPrefix = this._key(`${prefix}/${versionId}/`);
    let continuationToken;
    do {
      const listResp = await this.client.send(new ListObjectsV2Command({
        Bucket: this.bucket,
        Prefix: fullPrefix,
        ContinuationToken: continuationToken,
      }));

      if (listResp.Contents && listResp.Contents.length > 0) {
        await this.client.send(new DeleteObjectsCommand({
          Bucket: this.bucket,
          Delete: {
            Objects: listResp.Contents.map(obj => ({ Key: obj.Key })),
          },
        }));
      }

      continuationToken = listResp.IsTruncated ? listResp.NextContinuationToken : undefined;
    } while (continuationToken);
  }

  async test() {
    await this.client.send(new ListObjectsV2Command({
      Bucket: this.bucket,
      Prefix: this._key('.iback-test'),
      MaxKeys: 1,
    }));
    return true;
  }
}

module.exports = S3StorageProvider;
