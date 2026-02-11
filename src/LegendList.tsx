import type { LegendListProps, LegendListRef } from '@legendapp/list'
import React from 'react'
import { useAnimatedReaction, useSharedValue } from 'react-native-reanimated'

import {
  useChainCallback,
  useCollapsibleStyle,
  useScrollHandlerY,
  useSharedAnimatedRef,
  useTabNameContext,
  useTabsContext,
  useUpdateScrollViewContentSize,
} from './hooks'

let AnimatedLegendList: any = null

const ensureLegendList = () => {
  if (AnimatedLegendList) {
    return
  }

  try {
    const legendListModule = require('@legendapp/list/reanimated')
    AnimatedLegendList = legendListModule.AnimatedLegendList
  } catch {
    console.error(
      'The optional dependency @legendapp/list is not installed. Please install it to use the LegendList component.'
    )
  }
}

const LegendListMemo = React.memo(
  React.forwardRef((props: any, passRef: any) => {
    ensureLegendList()
    return AnimatedLegendList ? (
      <AnimatedLegendList ref={passRef} {...props} />
    ) : (
      <></>
    )
  })
)

function LegendListImpl<T>(
  {
    style,
    onContentSizeChange,
    refreshControl,
    contentContainerStyle: _contentContainerStyle,
    ...rest
  }: Omit<LegendListProps<T>, 'onScroll'>,
  passRef: React.Ref<LegendListRef>
) {
  const name = useTabNameContext()
  const { setRef, contentInset, scrollY } = useTabsContext()
  const ref = useSharedAnimatedRef<any>(passRef)

  const { scrollHandler, enable } = useScrollHandlerY(name)

  const hadLoad = useSharedValue(false)

  // LegendList doesn't have onLoad, so enable scroll handler after first render
  React.useEffect(() => {
    setTimeout(() => {
      console.log(`[ScrollSync] [${name}] LegendList setting hadLoad to true`)
      hadLoad.value = true
    }, 0)
  }, [hadLoad, name])

  useAnimatedReaction(
    () => {
      return hadLoad.value
    },
    (ready) => {
      if (ready) {
        console.log(`[ScrollSync] [${name}] LegendList enabling scroll handler`)
        enable(true)
      }
    }
  )

  const { progressViewOffset, contentContainerStyle } = useCollapsibleStyle()

  // Debug: log what useCollapsibleStyle returns
  React.useEffect(() => {
    console.log(
      `[ScrollSync] [${name}] useCollapsibleStyle returned - paddingTop: ${contentContainerStyle?.paddingTop}, progressViewOffset: ${progressViewOffset}`
    )
  }, [name, contentContainerStyle?.paddingTop, progressViewOffset])

  React.useEffect(() => {
    setRef(name, ref)
  }, [name, ref, setRef])

  const scrollContentSizeChange = useUpdateScrollViewContentSize({
    name,
  })

  const scrollContentSizeChangeHandlers = useChainCallback(
    React.useMemo(
      () => [scrollContentSizeChange, onContentSizeChange],
      [onContentSizeChange, scrollContentSizeChange]
    )
  )

  const memoRefreshControl = React.useMemo(
    () =>
      refreshControl &&
      React.cloneElement(refreshControl, {
        progressViewOffset,
        ...refreshControl.props,
      }),
    [progressViewOffset, refreshControl]
  )

  // Use contentInset like FlatList instead of paddingTop
  const memoContentInset = React.useMemo(
    () => ({ top: contentInset }),
    [contentInset]
  )

  // Capture the initial scrollY value on first render
  // This ensures tabs that mount after sync has already run will start at the correct position
  const initialScrollY = React.useRef(scrollY.value[name] || 0)

  const memoContentOffset = React.useMemo(() => {
    // contentOffset should account for the initial scroll position
    // e.g., if contentInset is 300 and we should be scrolled to 142,
    // contentOffset should be -(300 - 142) = -158
    console.log(
      `[ScrollSync] [${name}] LegendList setting contentOffset to ${-(contentInset - initialScrollY.current)} (contentInset: ${contentInset}, initialScrollY: ${initialScrollY.current})`
    )
    return { x: 0, y: -(contentInset - initialScrollY.current) }
  }, [contentInset, name])

  const memoContentContainerStyle = React.useMemo(() => {
    const merged = {
      ...(contentContainerStyle || {}),
      ...(typeof _contentContainerStyle === 'object'
        ? _contentContainerStyle
        : {}),
    }
    console.log(
      `[ScrollSync] [${name}] memoContentContainerStyle - paddingTop: ${merged.paddingTop}`
    )
    return merged
  }, [_contentContainerStyle, contentContainerStyle, name])

  const memoStyle = React.useMemo(() => [style], [style])

  return (
    <LegendListMemo
      {...rest}
      ref={ref}
      style={memoStyle}
      contentContainerStyle={memoContentContainerStyle}
      progressViewOffset={progressViewOffset}
      bouncesZoom={false}
      onScroll={scrollHandler}
      refreshControl={memoRefreshControl}
      contentInset={memoContentInset}
      contentOffset={memoContentOffset}
      automaticallyAdjustContentInsets={false}
      onContentSizeChange={scrollContentSizeChangeHandlers}
    />
  )
}

/**
 * Use like a regular LegendList.
 */
export const LegendList = React.forwardRef(LegendListImpl) as <T>(
  p: LegendListProps<T> & { ref?: React.Ref<LegendListRef> }
) => React.ReactElement
