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
  it('data-bounce theo prop', () => {
    expect(render(<YarnBall />).container.firstElementChild!.getAttribute('data-bounce')).toBe('0');
    expect(render(<YarnBall bounce />).container.firstElementChild!.getAttribute('data-bounce')).toBe('1');
  });
});
