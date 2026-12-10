'use client';

import PropTypes from 'prop-types';
import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import { useInView } from 'react-intersection-observer';

import { loadChangelogPosts } from './actions';

// Appends older changelog entries as the reader nears the end of the list.
// The button is the fallback for keyboard users and for a failed request.
const ChangelogLoader = ({ initialOffset }) => {
  const [items, setItems] = useState([]);
  const [nextOffset, setNextOffset] = useState(initialOffset);
  const [hasError, setHasError] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [triggerRef, isTriggerInView] = useInView({ rootMargin: '400px' });

  // Refs, not state, guard against a second request for the same batch:
  // isPending and nextOffset can update in different renders, so a check on
  // state alone can briefly see "not loading" with the old offset.
  const isLoadingRef = useRef(false);
  const offsetRef = useRef(initialOffset);

  const loadMore = useCallback(() => {
    if (isLoadingRef.current || offsetRef.current === null) return;
    isLoadingRef.current = true;

    startTransition(async () => {
      try {
        const result = await loadChangelogPosts(offsetRef.current);
        offsetRef.current = result.nextOffset;
        startTransition(() => {
          setItems((prev) => [...prev, ...result.items]);
          setNextOffset(result.nextOffset);
          setHasError(false);
        });
      } catch {
        startTransition(() => setHasError(true));
      } finally {
        isLoadingRef.current = false;
      }
    });
  }, []);

  // nextOffset is a dependency so the next batch loads while the trigger
  // stays in view (a tall screen or a fast scroll).
  useEffect(() => {
    if (isTriggerInView && !hasError && !isPending) loadMore();
  }, [isTriggerInView, hasError, isPending, nextOffset, loadMore]);

  return (
    <>
      {items}
      {nextOffset !== null && (
        <div ref={triggerRef} className="flex w-full justify-center pt-10 pb-4">
          <button
            type="button"
            className="text-sm text-gray-new-40 transition-colors duration-200 hover:text-black-pure disabled:cursor-wait dark:text-gray-new-60 dark:hover:text-white"
            disabled={isPending}
            onClick={loadMore}
          >
            {isPending && 'Loading older updates...'}
            {!isPending && hasError && 'Couldn’t load older updates. Try again'}
            {!isPending && !hasError && 'Load older updates'}
          </button>
        </div>
      )}
    </>
  );
};

ChangelogLoader.propTypes = {
  initialOffset: PropTypes.number.isRequired,
};

export default ChangelogLoader;
