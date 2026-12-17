'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import PropTypes from 'prop-types';
import { useEffect, useId, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import * as yup from 'yup';

import Button from 'components/shared/button';
import Field from 'components/shared/field';
import Link from 'components/shared/link';
import SelectField from 'components/shared/select-field';
import { FORM_STATES } from 'constants/forms';
import LINKS from 'constants/links';
import CheckIcon from 'icons/check.inline.svg';
import { checkBlacklistEmails } from 'utils/check-blacklist-emails';
import { doNowOrAfterSomeTime } from 'utils/forms';
import sendGtagEvent from 'utils/send-gtag-event';

import { DATABASE_SIZES, EVENT_NAME, SOURCE_DATABASES } from './data';

const schema = yup
  .object({
    firstname: yup.string().required('Required field'),
    lastname: yup.string().required('Required field'),
    email: yup
      .string()
      .email('Please enter a valid email')
      .required('Required field')
      .test(checkBlacklistEmails({ validation: { useDefaultBlockList: true } })),
    companyWebsite: yup.string(),
    databaseSize: yup.string().notOneOf(['hidden'], 'Required field'),
    sourceDatabase: yup.string().notOneOf(['hidden'], 'Required field'),
    message: yup.string(),
  })
  .required();

const labelClassName = 'text-sm !text-gray-new-30 dark:!text-gray-new-90';
const inputClassName =
  'mt-3 rounded-none border-gray-new-80 bg-black-new placeholder:text-gray-new-50 dark:border-gray-new-20';

// Where the visitor came from on neon.com, so each callout can be measured.
const getSource = () => {
  const param = new URLSearchParams(window.location.search).get('source');
  if (param) return param;
  try {
    const referrer = new URL(document.referrer);
    if (referrer.host === window.location.host) return referrer.pathname;
    return referrer.host || 'direct';
  } catch {
    return 'direct';
  }
};

const MigrationForm = ({ id = 'migration-form' }) => {
  const formId = useId();
  const sourceRef = useRef('direct');
  const [formState, setFormState] = useState(FORM_STATES.DEFAULT);

  useEffect(() => {
    sourceRef.current = getSource();
  }, []);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(schema),
    mode: 'onSubmit',
    defaultValues: {
      databaseSize: 'hidden',
      sourceDatabase: 'hidden',
      message: '',
    },
  });

  const onSubmit = async (data, e) => {
    e.preventDefault();
    const { firstname, lastname, email, companyWebsite, databaseSize, sourceDatabase, message } =
      data;
    const loadingAnimationStartedTime = Date.now();
    setFormState(FORM_STATES.LOADING);

    try {
      if (window.zaraz) {
        await sendGtagEvent('identify', { email });
        await sendGtagEvent(EVENT_NAME, {
          email,
          first_name: firstname,
          last_name: lastname,
          company_website: companyWebsite,
          database_size: databaseSize,
          source_database: sourceDatabase,
          message,
          source: sourceRef.current,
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

  const isDisabled = formState === FORM_STATES.LOADING;

  return (
    <figure
      className="doc-cta not-prose relative mt-9 mb-[22px] scroll-mt-20 border border-gray-new-80 px-7 py-6 dark:border-gray-new-20 dark:shadow-contact lg:scroll-mt-5 sm:p-6"
      id={id}
      data-test="migration-form"
    >
      <h2 className="p-0 text-2xl leading-snug font-medium tracking-extra-tight text-gray-new-8 dark:text-white">
        Tell us about your migration
      </h2>
      <p className="mt-2 mb-0 text-lg leading-normal tracking-tight text-gray-new-40 dark:text-gray-new-70">
        You get a migration plan for your current database by email. For larger databases, someone
        from the Neon team follows up personally.
      </p>
      {formState !== FORM_STATES.SUCCESS ? (
        <form
          className="mt-6 grid grid-cols-2 gap-6 md:grid-cols-1"
          noValidate
          onSubmit={handleSubmit(onSubmit)}
        >
          <Field
            theme="transparent"
            errorTheme="tooltip"
            name="firstname"
            id={`${formId}-firstname`}
            label="First name *"
            autoComplete="given-name"
            placeholder="Marques"
            labelClassName={labelClassName}
            inputClassName={inputClassName}
            error={errors.firstname?.message}
            isDisabled={isDisabled}
            {...register('firstname')}
          />
          <Field
            theme="transparent"
            errorTheme="tooltip"
            name="lastname"
            id={`${formId}-lastname`}
            label="Last name *"
            autoComplete="family-name"
            placeholder="Hansen"
            labelClassName={labelClassName}
            inputClassName={inputClassName}
            error={errors.lastname?.message}
            isDisabled={isDisabled}
            {...register('lastname')}
          />
          <Field
            theme="transparent"
            errorTheme="tooltip"
            name="email"
            id={`${formId}-email`}
            label="Work email *"
            type="email"
            autoComplete="email"
            placeholder="info@acme.com"
            labelClassName={labelClassName}
            inputClassName={inputClassName}
            error={errors.email?.message}
            isDisabled={isDisabled}
            {...register('email')}
          />
          <Field
            theme="transparent"
            errorTheme="tooltip"
            name="companyWebsite"
            id={`${formId}-company-website`}
            label="Company website"
            placeholder="acme.com"
            labelClassName={labelClassName}
            inputClassName={inputClassName}
            isDisabled={isDisabled}
            {...register('companyWebsite')}
          />
          <Controller
            name="sourceDatabase"
            control={control}
            render={({ field }) => (
              <SelectField
                {...field}
                theme="transparent"
                errorTheme="tooltip"
                label="Current database *"
                placeholder="Select your current database"
                options={SOURCE_DATABASES}
                labelClassName={labelClassName}
                inputClassName={inputClassName}
                isDisabled={isDisabled}
                error={errors.sourceDatabase?.message}
              />
            )}
          />
          <Controller
            name="databaseSize"
            control={control}
            render={({ field }) => (
              <SelectField
                {...field}
                theme="transparent"
                errorTheme="tooltip"
                label="Database size *"
                placeholder="Select database size"
                options={DATABASE_SIZES}
                labelClassName={labelClassName}
                inputClassName={inputClassName}
                isDisabled={isDisabled}
                error={errors.databaseSize?.message}
              />
            )}
          />
          <Field
            className="col-span-full"
            theme="transparent"
            name="message"
            id={`${formId}-message`}
            label="Anything else we should know?"
            tag="textarea"
            placeholder="Downtime window, extensions, timeline, compliance requirements..."
            labelClassName={labelClassName}
            inputClassName={`${inputClassName} !h-auto min-h-[112px] py-2.5`}
            isDisabled={isDisabled}
            {...register('message')}
          />
          <div className="col-span-full flex items-end justify-between gap-6 sm:flex-col sm:items-start sm:gap-4">
            <p className="max-w-[320px] text-sm leading-normal tracking-tight text-gray-new-40 dark:text-gray-new-60 sm:max-w-full">
              By submitting you agree to the{' '}
              <Link
                className="decoration-dashed"
                to={LINKS.websiteTerms}
                theme="grey-85-underlined"
              >
                Terms of Use
              </Link>{' '}
              and acknowledge the{' '}
              <Link
                className="decoration-dashed"
                to={LINKS.privacyPolicy}
                theme="grey-85-underlined"
              >
                Privacy Notice
              </Link>
              .
            </p>
            <Button
              className="h-12 min-w-[200px] px-6 text-base leading-none font-medium sm:w-full"
              type="submit"
              theme="white-filled-multi"
              disabled={isDisabled}
            >
              {formState === FORM_STATES.LOADING ? 'Submitting...' : 'Get migration help'}
            </Button>
          </div>
          {formState === FORM_STATES.ERROR && (
            <p className="col-span-full text-sm text-secondary-1" role="alert">
              Something went wrong. Email{' '}
              <Link to="mailto:atli@neon.tech" theme="green">
                atli@neon.tech
              </Link>{' '}
              and we&apos;ll pick it up from there.
            </p>
          )}
        </form>
      ) : (
        <div
          className="mt-6 flex min-h-10 items-center gap-2 sm:min-h-0"
          data-test="success-message"
        >
          <CheckIcon className="size-4 shrink-0 text-green-45" aria-hidden />
          <p className="text-[17px] font-light">
            Thanks. Check your inbox for a migration plan for your database.
          </p>
        </div>
      )}
    </figure>
  );
};

MigrationForm.propTypes = {
  id: PropTypes.string,
};

export default MigrationForm;
