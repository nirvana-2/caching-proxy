class Cache {
    constructor() {
        this.store = new Map();
    }

    generateKey(req) {
        return `${req.method}:${req.originalurl}`;
    }
    get(key) {
        return this.store.get(key);
    }
    set(key, value) {
        this.store.set(key, value);
    }
    clear() {
        this.store.clear();
        console.log("Cache cleared successfully");
    }
}
module.exports = new Cache();