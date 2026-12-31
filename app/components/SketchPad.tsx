"use client";

import type { PointerEvent } from "react";
import { useCallback, useEffect, useRef } from "react";

/** Points are measured from the middle of the pad, in pad heights, so drawings survive a resize. */
type Point = [number, number];
type Line = { color: string; points: Point[] };

type SketchPadProps = {
  color: string;
  className: string;
  label: string;
  /** Called with the length of every bit that is drawn, in pad heights. */
  onInk: (length: number) => void;
};

export default function SketchPad({ color, className, label, onInk }: SketchPadProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const linesRef = useRef<Line[]>([]);
  const activeRef = useRef<Line | null>(null);

  const paint = useCallback(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) {
      return;
    }

    const { width, height } = canvas;
    context.clearRect(0, 0, width, height);
    context.lineCap = "round";
    context.lineJoin = "round";
    context.lineWidth = height * 0.024;

    for (const line of linesRef.current) {
      context.strokeStyle = line.color;
      context.beginPath();
      line.points.forEach(([x, y], index) => {
        const px = width / 2 + x * height;
        const py = height / 2 + y * height;
        if (index === 0) {
          context.moveTo(px, py);
        }
        context.lineTo(px, py);
      });
      context.stroke();
    }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const observer = new ResizeObserver(() => {
      const ratio = Math.min(window.devicePixelRatio, 2);
      canvas.width = canvas.clientWidth * ratio;
      canvas.height = canvas.clientHeight * ratio;
      paint();
    });

    observer.observe(canvas);
    return () => observer.disconnect();
  }, [paint]);

  const pointFrom = (event: PointerEvent<HTMLCanvasElement>): Point => {
    const rect = event.currentTarget.getBoundingClientRect();
    return [
      (event.clientX - rect.left - rect.width / 2) / rect.height,
      (event.clientY - rect.top - rect.height / 2) / rect.height,
    ];
  };

  const start = (event: PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    activeRef.current = { color, points: [pointFrom(event)] };
    linesRef.current.push(activeRef.current);
    onInk(0.02);
    paint();
  };

  const extend = (event: PointerEvent<HTMLCanvasElement>) => {
    const line = activeRef.current;
    if (line) {
      const point = pointFrom(event);
      const previous = line.points[line.points.length - 1];
      line.points.push(point);
      onInk(Math.hypot(point[0] - previous[0], point[1] - previous[1]));
      paint();
    }
  };

  const stop = () => {
    activeRef.current = null;
  };

  return (
    <canvas
      ref={canvasRef}
      className={className}
      aria-label={label}
      onPointerDown={start}
      onPointerMove={extend}
      onPointerUp={stop}
      onPointerCancel={stop}
    />
  );
}
