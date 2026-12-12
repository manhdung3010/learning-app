// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { YarnBall } from '../../src/ui/YarnBall';

describe('YarnBall', () => {
  it('vẽ lưới 12×12 bằng các ô vuông, ẩn với trình đọc màn hình', () => {
    const { container } = render(<YarnBall />);
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('viewBox')).toBe('0 0 12 12');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('shape-rendering')).toBe('crispEdges');
    expect(container.querySelectorAll('rect').length).toBeGreaterThan(40);
  });
  it('data-moving và biến --travel/--spin-n theo prop (số nấc quay = ceil(travelMs / 600))', () => {
    const rest = render(<YarnBall />).container.firstElementChild as HTMLElement;
    expect(rest.getAttribute('data-moving')).toBe('0');
    const el = render(<YarnBall moving travelMs={1300} />).container.firstElementChild as HTMLElement;
    expect(el.getAttribute('data-moving')).toBe('1');
    expect(el.style.getPropertyValue('--travel')).toBe('1300ms');
    expect(el.style.getPropertyValue('--spin-n')).toBe('3');
    const exact = render(<YarnBall moving travelMs={1200} />).container.firstElementChild as HTMLElement;
    expect(exact.style.getPropertyValue('--spin-n')).toBe('2');
  });
});
