'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import PropTypes from 'prop-types';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import * as yup from 'yup';

import Button from 'components/shared/button';
import Field from 'components/shared/field';
import { FORM_STATES } from 'constants/forms';
import CheckIcon from 'icons/check.inline.svg';
import { cn } from 'utils/cn';
import { doNowOrAfterSomeTime } from 'utils/forms';
import sendGtagEvent from 'utils/send-gtag-event';

import DATA from './data';

// Schema for validation
const createSchema = ({ showGithubUrl } = {}) =>
  yup.object({
    url: yup.string().required('This field is required'),
    ...(showGithubUrl && {
      githubUrl: yup.string().url('Please enter a valid URL').required('This field is required'),
    }),
    email: yup
      .string()
      .email('Please enter a valid email address')
      .required('This field is required'),
  });

const fieldProps = {
  theme: 'transparent',
  inputClassName:
    'mt-3 rounded-none bg-black-new border-gray-new-80 placeholder:text-gray-new-50 dark:border-gray-new-20',
  labelClassName: 'text-sm !text-gray-new-30 dark:!text-gray-new-90',
};

const ProgramForm = ({ type, id = `${type}-form`, className = null, children = null }) => {
  const formId = useId();
  const { title, description, placeholder, buttonText, showGithubUrl } = DATA[type];
  const [formState, setFormState] = useState(FORM_STATES.DEFAULT);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(createSchema({ showGithubUrl })),
    mode: 'onSubmit',
  });

  const onSubmit = async (data, e) => {
    e.preventDefault();
    const { url, email, githubUrl } = data;
    const loadingAnimationStartedTime = Date.now();

    setFormState(FORM_STATES.LOADING);

    try {
      if (window.zaraz) {
        const { eventName } = DATA[type];

        // Send identify event with user provided email
        await sendGtagEvent('identify', { email });
        await sendGtagEvent(eventName, {
          email,
          url,
          ...(showGithubUrl && { githubUrl }),
        });
      }

      doNowOrAfterSomeTime(() => {
        setFormState(FORM_STATES.SUCCESS);
      }, loadingAnimationStartedTime);
    } catch (error) {
      if (error.name !== 'AbortError') {
        doNowOrAfterSomeTime(() => {
          setFormState(FORM_STATES.ERROR);
        }, loadingAnimationStartedTime);
      }
    }
  };

  return (
    <figure
      className={cn(
        'doc-cta not-prose relative mt-9 mb-[22px] scroll-mt-20 border border-gray-new-80 px-7 py-6 dark:border-gray-new-20 dark:shadow-contact lg:scroll-mt-5 sm:p-6',
        className
      )}
      id={id}
      data-test={`${type}-program-form`}
    >
      <h2 className="p-0 text-2xl leading-snug font-medium tracking-extra-tight text-gray-new-8 dark:text-white">
        {title}
      </h2>
      <p className="mt-2 mb-0 text-lg leading-normal tracking-tight text-gray-new-40 dark:text-gray-new-70">
        {description}
      </p>
      {formState !== FORM_STATES.SUCCESS ? (
        <form className="mt-6" noValidate onSubmit={handleSubmit(onSubmit)}>
          <div className="flex flex-col gap-6">
            <Field
              {...fieldProps}
              name="url"
              id={`${formId}-url`}
              label="Website URL *"
              placeholder={placeholder}
              error={errors.url?.message}
              isDisabled={formState === FORM_STATES.LOADING}
              {...register('url')}
            />

            {showGithubUrl && (
              <Field
                {...fieldProps}
                name="githubUrl"
                id={`${formId}-github-url`}
                label="GitHub Project Link *"
                type="url"
                placeholder="Enter a link to your GitHub project"
                error={errors.githubUrl?.message}
                isDisabled={formState === FORM_STATES.LOADING}
                {...register('githubUrl')}
              />
            )}

            <Field
              {...fieldProps}
              name="email"
              id={`${formId}-email`}
              label="Contact Email *"
              type="email"
              placeholder="Enter your email address"
              error={errors.email?.message}
              isDisabled={formState === FORM_STATES.LOADING}
              {...register('email')}
            />
          </div>

          <Button
            className="mt-8 h-12 w-full px-6 text-base leading-none font-medium"
            type="submit"
            theme="white-filled-multi"
            disabled={formState === FORM_STATES.LOADING}
          >
            {formState === FORM_STATES.LOADING ? 'Submitting...' : buttonText}
          </Button>
        </form>
      ) : (
        <div
          className="mt-6 flex min-h-10 items-center gap-2 sm:min-h-0"
          data-test="success-message"
        >
          <CheckIcon className="size-4 shrink-0 text-green-45" aria-hidden />
          <p className="text-[17px] font-light">
            We&apos;ve received your application and will be in touch soon.
          </p>
        </div>
      )}
      {children}
    </figure>
  );
};

ProgramForm.propTypes = {
  children: PropTypes.node,
  className: PropTypes.string,
  id: PropTypes.string,
  type: PropTypes.oneOf(Object.keys(DATA)).isRequired,
};

export default ProgramForm;
