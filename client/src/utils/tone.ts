/**
 * Màu của tộc hệ, hệ thống, hạng... trong dữ liệu được chọn cho nền tối.
 * Pha với mực để chữ vẫn đọc rõ trên nền sáng mà không mất sắc riêng.
 */
export function inkOf(color: string | undefined): string {
  return `color-mix(in oklab, ${color || '#12303a'} 46%, #0d2831)`;
}
