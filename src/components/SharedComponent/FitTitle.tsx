'use client'

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect

export interface FitTitleProps {
  title: string
  className?: string
  as?: 'h3' | 'h2' | 'h4' | 'div' | 'span'
  titleTooltip?: string
  /** Reserved line count (default 3). */
  lines?: number
  /** Line-height ratio used for measurement and reserved height (default 1.3). */
  lineHeight?: number
  /** Smallest font size to try before clamping (default 15). */
  minSize?: number
  /** Font weight class (default bold). */
  fontWeight?: 'bold' | 'semibold'
  /** Override the viewport-based base size, e.g. a clamp() equivalent. */
  sizeForWidth?: (viewportWidth: number) => number
}

/**
 * Shared auto-fitting title component for marquee and grid content cards.
 * - Base font: desktop 20px, tablet 18px, mobile 17px, line-height 1.3.
 * - Reserved height: exactly 3 lines (min-height: calc(3 * 1.3em)).
 * - Auto-fits extra-long titles step-by-step down to 15px until it fits in 3 lines.
 * - Clamps at 3 lines with ellipsis if still overflowing at 15px.
 * - Shows full title in tooltip (title attribute).
 * - No layout shift: measures synchronously in layoutEffect & attaches ResizeObserver.
 */
export const FitTitle: React.FC<FitTitleProps> = ({
  title,
  className = '',
  as: Component = 'h3',
  titleTooltip,
  lines = 3,
  lineHeight = 1.3,
  minSize = 15,
  fontWeight = 'bold',
  sizeForWidth,
}) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const textRef = useRef<HTMLElement>(null)
  const [fontSize, setFontSize] = useState<number | null>(null)
  const [isClamped, setIsClamped] = useState(false)

  const fitText = () => {
    const container = containerRef.current
    const textEl = textRef.current
    if (!container || !textEl) return

    const width = window.innerWidth
    const baseSize = sizeForWidth
      ? sizeForWidth(width)
      : width >= 1024
        ? 20
        : width >= 640
          ? 18
          : 17

    // Temporarily reset styles for accurate measurement
    textEl.style.display = 'block'
    textEl.style.webkitLineClamp = 'unset'
    textEl.style.webkitBoxOrient = 'unset'
    textEl.style.overflow = 'visible'

    let currentSize = baseSize
    textEl.style.fontSize = `${currentSize}px`
    textEl.style.lineHeight = `${lineHeight}`

    // Max height budget for `lines` lines at currentSize
    // Allow small 2px buffer for font metric rounding
    while (currentSize > minSize) {
      const maxLineHeight = currentSize * lineHeight * lines + 2.5
      if (textEl.scrollHeight <= maxLineHeight) {
        break
      }
      currentSize -= 1
      textEl.style.fontSize = `${currentSize}px`
    }

    const finalMaxHeight = currentSize * lineHeight * lines + 2.5
    const stillOverflows = textEl.scrollHeight > finalMaxHeight

    if (stillOverflows) {
      textEl.style.display = '-webkit-box'
      textEl.style.webkitBoxOrient = 'vertical'
      textEl.style.webkitLineClamp = `${lines}`
      textEl.style.overflow = 'hidden'
      setIsClamped(true)
    } else {
      textEl.style.display = 'block'
      textEl.style.webkitLineClamp = 'unset'
      textEl.style.webkitBoxOrient = 'unset'
      textEl.style.overflow = 'visible'
      setIsClamped(false)
    }

    setFontSize(currentSize)
  }

  useIsomorphicLayoutEffect(() => {
    fitText()
  }, [title, lines, lineHeight, minSize, sizeForWidth])

  useEffect(() => {
    fitText()

    // Re-check after webfonts are finished loading
    if (typeof document !== 'undefined' && 'fonts' in document) {
      document.fonts.ready.then(() => fitText())
    }

    const container = containerRef.current
    if (!container || typeof ResizeObserver === 'undefined') return

    const ro = new ResizeObserver(() => {
      fitText()
    })
    ro.observe(container)
    return () => ro.disconnect()
  }, [title, lines, lineHeight, minSize, sizeForWidth])

  const reservedHeight = `calc(${lines} * ${lineHeight}em)`

  return (
    <div
      ref={containerRef}
      className="relative flex w-full flex-col justify-start overflow-hidden"
      style={{
        lineHeight,
        minHeight: reservedHeight,
        height: reservedHeight,
      }}
    >
      <Component
        ref={textRef as any}
        title={titleTooltip || title}
        className={`break-words tracking-tight transition-colors ${fontWeight === 'semibold' ? 'font-semibold' : 'font-bold'} ${className}`}
        style={{
          lineHeight,
          fontSize: fontSize ? `${fontSize}px` : undefined,
          display: isClamped ? '-webkit-box' : undefined,
          WebkitBoxOrient: isClamped ? 'vertical' : undefined,
          WebkitLineClamp: isClamped ? lines : undefined,
          overflow: isClamped ? 'hidden' : undefined,
        }}
      >
        {title}
      </Component>
    </div>
  )
}

export default FitTitle
