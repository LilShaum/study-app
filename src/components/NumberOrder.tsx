import type { Course } from '@/schema/course';
import { applyNumberOrder, numberOrder } from '@/lib/library/arrange';
/** "Put in order: 10, 13, 15, 17, 19" when a class's names number its lectures and the list disagrees. */
export function NumberOrder({ courses, ids, code, className = '' }: { courses: Record<string, Course>; ids: string[]; code: string | null; className?: string }) {
  const order = numberOrder(courses, ids, code);
  if (!order) return null;
  return (
    <p className={className}>
      <button type="button" onClick={() => applyNumberOrder(order.ids, code)} className="tap-safe text-left text-small text-accent hover:underline">
        Put in order: {order.numbers.join(', ')}
      </button>
    </p>
  );
}
