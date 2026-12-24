export interface Poolable {
  active: boolean;
}

export class ObjectPool<T extends Poolable> {
  private readonly items: T[];
  private activeTotal = 0;

  constructor(capacity: number, factory: () => T) {
    this.items = new Array<T>(capacity);
    for (let i = 0; i < capacity; i += 1) {
      const item = factory();
      item.active = false;
      this.items[i] = item;
    }
  }

  acquire(): T | null {
    for (let i = 0; i < this.items.length; i += 1) {
      if (!this.items[i].active) {
        this.items[i].active = true;
        this.activeTotal += 1;
        return this.items[i];
      }
    }
    return null;
  }

  release(item: T): void {
    if (!item.active) return;
    item.active = false;
    this.activeTotal = Math.max(0, this.activeTotal - 1);
  }

  releaseAll(onRelease?: (item: T) => void): void {
    for (let i = 0; i < this.items.length; i += 1) {
      const item = this.items[i];
      if (item.active) {
        item.active = false;
        if (onRelease) onRelease(item);
      }
    }
    this.activeTotal = 0;
  }

  forEachActive(callback: (item: T) => void): void {
    for (let i = 0; i < this.items.length; i += 1) {
      if (this.items[i].active) {
        callback(this.items[i]);
      }
    }
  }

  get activeCount(): number {
    return this.activeTotal;
  }

  get capacity(): number {
    return this.items.length;
  }
}
