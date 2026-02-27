/**
 * BaseRepository — Generic CRUD abstraction over a Mongoose model.
 *
 * Clean Architecture principle: The repository is the ONLY layer that
 * directly touches Mongoose. Services interact with data through this
 * interface, making it trivial to swap MongoDB for another store later.
 *
 * Subclasses extend this and add domain-specific query methods.
 */
class BaseRepository {
  /**
   * @param {mongoose.Model} Model  The Mongoose model this repo manages
   */
  constructor(Model) {
    this.Model = Model;
  }

  // ── Create ──────────────────────────────────────────────

  /**
   * Persist a new document.
   * @param {object} data
   * @returns {Promise<Document>}
   */
  async create(data) {
    const doc = await this.Model.create(data);
    return doc;
  }

  // ── Read ────────────────────────────────────────────────

  /**
   * Find a single document by its MongoDB _id.
   * @param {string} id
   * @param {object} [options]
   * @param {string|object} [options.select]   Fields to include/exclude
   * @param {Array<{path:string,select?:string}>} [options.populate]
   * @param {boolean} [options.lean]  Return plain JS object (faster reads)
   * @returns {Promise<Document|null>}
   */
  async findById(id, options = {}) {
    let query = this.Model.findById(id);
    query = this._applyOptions(query, options);
    return query.exec();
  }

  /**
   * Find one document matching filter.
   * @param {object} filter
   * @param {object} [options]
   * @returns {Promise<Document|null>}
   */
  async findOne(filter, options = {}) {
    let query = this.Model.findOne(filter);
    query = this._applyOptions(query, options);
    return query.exec();
  }

  /**
   * Find all documents matching filter with pagination.
   * @param {object} filter
   * @param {object} [options]
   * @param {string}  [options.sort]
   * @param {number}  [options.skip]
   * @param {number}  [options.limit]
   * @param {string|object} [options.select]
   * @param {Array}   [options.populate]
   * @param {boolean} [options.lean]
   * @returns {Promise<Document[]>}
   */
  async findMany(filter = {}, options = {}) {
    let query = this.Model.find(filter);
    query = this._applyOptions(query, options);
    if (options.sort)  query = query.sort(options.sort);
    if (options.skip)  query = query.skip(options.skip);
    if (options.limit) query = query.limit(options.limit);
    return query.exec();
  }

  /**
   * Count documents matching filter.
   * @param {object} filter
   * @returns {Promise<number>}
   */
  async count(filter = {}) {
    return this.Model.countDocuments(filter);
  }

  // ── Update ──────────────────────────────────────────────

  /**
   * Find by id and apply updates. Returns the updated document.
   * @param {string} id
   * @param {object} updates
   * @param {object} [options]
   * @returns {Promise<Document|null>}
   */
  async updateById(id, updates, options = {}) {
    return this.Model.findByIdAndUpdate(id, updates, {
      new:           true,
      runValidators: true,
      ...options,
    }).exec();
  }

  /**
   * Find one by filter and apply updates.
   * @param {object} filter
   * @param {object} updates
   * @param {object} [mongooseOptions]
   * @returns {Promise<Document|null>}
   */
  async updateOne(filter, updates, mongooseOptions = {}) {
    return this.Model.findOneAndUpdate(filter, updates, {
      new:           true,
      runValidators: true,
      ...mongooseOptions,
    }).exec();
  }

  // ── Delete ──────────────────────────────────────────────

  /**
   * Permanently delete a document by id.
   * @param {string} id
   * @returns {Promise<Document|null>}
   */
  async deleteById(id) {
    return this.Model.findByIdAndDelete(id).exec();
  }

  // ── Aggregate ───────────────────────────────────────────

  /**
   * Run a MongoDB aggregation pipeline.
   * @param {object[]} pipeline
   * @returns {Promise<any[]>}
   */
  async aggregate(pipeline) {
    return this.Model.aggregate(pipeline).exec();
  }

  // ── Private helpers ─────────────────────────────────────

  _applyOptions(query, options) {
    if (options.select)   query = query.select(options.select);
    if (options.lean)     query = query.lean();
    if (options.populate) {
      const pops = Array.isArray(options.populate) ? options.populate : [options.populate];
      pops.forEach((p) => { query = query.populate(p); });
    }
    return query;
  }
}

module.exports = BaseRepository;
