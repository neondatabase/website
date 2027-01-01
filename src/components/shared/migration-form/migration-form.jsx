'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import Image from 'next/image';
import PropTypes from 'prop-types';
import { useEffect, useId, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import * as yup from 'yup';

import Button from 'components/shared/button';
import Field from 'components/shared/field';
import FormErrorMessage from 'components/shared/form-error-message';
import Link from 'components/shared/link';
import SelectField from 'components/shared/select-field';
import { FORM_STATES } from 'constants/forms';
import LINKS from 'constants/links';
import formPattern from 'images/pages/contact-sales/form-pattern.png';
import { checkBlacklistEmails } from 'utils/check-blacklist-emails';
import { doNowOrAfterSomeTime } from 'utils/forms';
import sendGtagEvent from 'utils/send-gtag-event';

import {
  DATABASE_SIZES,
  EVENT_NAME,
  SALES_EVENT_NAME,
  SALES_REASON,
  SOURCE_DATABASES,
} from './data';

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

const labelClassName = 'text-[15px] leading-snug tracking-tight text-gray-new-90 md:text-sm';
const inputClassName =
  'mt-2 h-11 rounded-none border-gray-new-20 bg-black-pure! px-4 text-base leading-snug tracking-tight text-white placeholder:text-gray-new-50 focus:border-white';

const selectClassName = `${inputClassName} h-auto min-h-11 gap-1 px-3 py-2 text-[15px] [&>span]:whitespace-normal`;

const optionsClassName = 'max-h-64! md:[&_[role=option]]:min-h-11';
const headingClassName =
  'text-2xl leading-snug font-medium tracking-extra-tight text-balance text-white xs:text-[22px]';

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

const getLabel = (options, value) =>
  options.find((option) => option.value === value)?.label || value;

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
    reset,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(schema),
    mode: 'onSubmit',
    defaultValues: {
      firstname: '',
      lastname: '',
      email: '',
      companyWebsite: '',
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
        const salesMessage = [
          'Migration assistance request',
          `Current database: ${getLabel(SOURCE_DATABASES, sourceDatabase)}`,
          `Database size: ${getLabel(DATABASE_SIZES, databaseSize)}`,
          `Submitted from: ${sourceRef.current}`,
          message ? `\n${message}` : '',
        ]
          .filter(Boolean)
          .join('\n');

        await sendGtagEvent('identify', { email });
        await sendGtagEvent(SALES_EVENT_NAME, {
          email,
          first_name: firstname,
          last_name: lastname,
          company_website: companyWebsite,
          company_size: '',
          reason_for_contact: SALES_REASON,
          message: salesMessage,
        });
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
        reset();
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

  const isSent = formState === FORM_STATES.SUCCESS;
  const isDisabled = formState === FORM_STATES.LOADING || isSent;
  const submitLabel = formState === FORM_STATES.LOADING ? 'Submitting...' : 'Get migration help';
  const fieldProps = {
    theme: 'transparent',
    errorTheme: 'inline',
    errorClassName: '-mb-3 lt:-mb-2 md:-mb-3',
    labelClassName,
    inputClassName,
    isDisabled,
  };

  return (
    <figure
      className="relative isolate scroll-mt-24 border border-gray-new-20 bg-black-pure px-8 py-6 text-white xl:px-7 md:p-5"
      id={id}
      data-test="migration-form"
    >
      <Image
        className="pointer-events-none absolute right-0 bottom-0 -z-10"
        src={formPattern}
        alt=""
        width={576}
        height={228}
      />
      <h2 className={headingClassName}>Tell us about your migration</h2>
      <p className="mt-2 text-base leading-normal tracking-tight text-gray-new-70">
        Share a few details about your database and we&apos;ll be in touch to help with the move.
      </p>
      <form
        className="mt-5 grid grid-cols-2 gap-5 lt:gap-y-4 md:grid-cols-1 md:gap-y-5"
        inert={formState === FORM_STATES.ERROR}
        noValidate
        onSubmit={handleSubmit(onSubmit)}
      >
        <Field
          {...fieldProps}
          name="firstname"
          id={`${formId}-firstname`}
          label="First name *"
          autoComplete="given-name"
          placeholder="Marques"
          error={errors.firstname?.message}
          {...register('firstname')}
        />
        <Field
          {...fieldProps}
          name="lastname"
          id={`${formId}-lastname`}
          label="Last name *"
          autoComplete="family-name"
          placeholder="Hansen"
          error={errors.lastname?.message}
          {...register('lastname')}
        />
        <Field
          {...fieldProps}
          name="email"
          id={`${formId}-email`}
          label="Work email *"
          type="email"
          autoComplete="email"
          placeholder="info@acme.com"
          error={errors.email?.message}
          {...register('email')}
        />
        <Field
          {...fieldProps}
          name="companyWebsite"
          id={`${formId}-company-website`}
          label="Company website"
          placeholder="acme.com"
          {...register('companyWebsite')}
        />
        <Controller
          name="sourceDatabase"
          control={control}
          render={({ field }) => (
            <SelectField
              {...field}
              className="min-w-0"
              wrapperClassName="flex flex-1"
              {...fieldProps}
              optionsClassName={optionsClassName}
              label="Current database *"
              placeholder="Select database"
              options={SOURCE_DATABASES}
              inputClassName={selectClassName}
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
              className="min-w-0"
              wrapperClassName="flex flex-1"
              {...fieldProps}
              optionsClassName={optionsClassName}
              label="Database size *"
              placeholder="Select size"
              options={DATABASE_SIZES}
              inputClassName={selectClassName}
              error={errors.databaseSize?.message}
            />
          )}
        />
        <Field
          className="col-span-full"
          {...fieldProps}
          name="message"
          id={`${formId}-message`}
          label="Anything else we should know?"
          tag="textarea"
          placeholder="Downtime window, extensions, timeline, compliance requirements..."
          inputClassName={`${inputClassName} h-auto! min-h-[104px] py-2.5`}
          {...register('message')}
        />
        <div className="col-span-full flex items-center justify-between gap-6 xl:gap-4 sm:flex-col sm:items-start">
          <p className="max-w-[320px] text-sm leading-normal tracking-tight text-gray-new-60 lt:leading-snug sm:max-w-full">
            By submitting you agree to the{' '}
            <Link to={LINKS.websiteTerms} theme="white-dashed">
              Terms of Use
            </Link>{' '}
            and acknowledge the{' '}
            <Link to={LINKS.privacyPolicy} theme="white-dashed">
              Privacy Notice
            </Link>
            .
          </p>
          <Button
            className="h-12 min-w-[200px] shrink-0 px-6 text-base leading-none font-medium xl:min-w-[180px] xl:px-5 sm:w-full"
            type="submit"
            theme="white-filled"
            aria-live="polite"
            disabled={isDisabled}
          >
            {isSent ? 'Sent!' : submitLabel}
          </Button>
        </div>
      </form>
      {formState === FORM_STATES.ERROR && (
        <FormErrorMessage onClose={() => setFormState(FORM_STATES.DEFAULT)} />
      )}
    </figure>
  );
};

MigrationForm.propTypes = {
  id: PropTypes.string,
};

export default MigrationForm;
