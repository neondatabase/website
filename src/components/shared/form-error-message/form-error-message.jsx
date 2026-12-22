'use client';

import PropTypes from 'prop-types';
import { useEffect, useRef } from 'react';

import Link from 'components/shared/link';
import CloseIcon from 'icons/close.inline.svg';

const FormErrorMessage = ({ onClose }) => {
  const closeRef = useRef(null);

  useEffect(() => {
    closeRef.current.focus({ preventScroll: true });
    closeRef.current.scrollIntoView({ block: 'nearest' });
  }, []);

  return (
    <div className="absolute inset-0 z-30 flex justify-center p-5" data-test="error-message">
      <div
        role="alert"
        className="relative z-10 flex max-h-[calc(100svh-8rem)] max-w-sm flex-col items-center justify-center text-center"
      >
        <h3 className="font-title text-[32px] leading-none font-medium tracking-extra-tight sm:text-[28px]">
          Oops, looks like there&apos;s a technical problem
        </h3>
        <p className="mt-3.5 max-w-[236px] leading-tight tracking-extra-tight text-gray-new-70">
          Please reach out to us directly at{' '}
          <Link
            className="border-b border-green-45/40 hover:border-green-45"
            theme="green"
            to="mailto:atli@neon.tech"
          >
            atli@neon.tech
          </Link>
        </p>
      </div>
      <button
        ref={closeRef}
        className="absolute top-4 right-4 z-20 scroll-mt-24 after:absolute after:-inset-3"
        type="button"
        onClick={onClose}
      >
        <CloseIcon className="size-4 text-white opacity-50 transition-opacity duration-300 hover:opacity-100" />
        <span className="sr-only">Close error message</span>
      </button>
      <span className="absolute inset-0 bg-[#0E0E11]/40 backdrop-blur-md" />
    </div>
  );
};

FormErrorMessage.propTypes = {
  onClose: PropTypes.func.isRequired,
};

export default FormErrorMessage;
