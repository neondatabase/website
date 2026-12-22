'use client';

import { yupResolver } from '@hookform/resolvers/yup';
import Image from 'next/image';
import PropTypes from 'prop-types';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import * as yup from 'yup';

import Button from 'components/shared/button';
import Field from 'components/shared/field';
import Link from 'components/shared/link';
import SelectField from 'components/shared/select-field';
import { FORM_STATES } from 'constants/forms';
import LINKS from 'constants/links';
import CheckIcon from 'icons/check.inline.svg';
import CloseIcon from 'icons/close.inline.svg';
import formPattern from 'images/pages/contact-sales/form-pattern.png';
import { checkBlacklistEmails } from 'utils/check-blacklist-emails';
import { doNowOrAfterSomeTime } from 'utils/forms';
import sendGtagEvent from 'utils/send-gtag-event';

const ErrorMessage = ({ onClose }) => (
  <div className="absolute inset-0 flex items-center justify-center p-5" data-test="error-message">
    <div className="relative z-10 flex max-w-sm flex-col items-center text-center">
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
    <button className="absolute top-4 right-4 z-20" type="button" onClick={onClose}>
      <CloseIcon className="size-4 text-white opacity-50 transition-opacity duration-300 hover:opacity-100" />
      <span className="sr-only">Close error message</span>
    </button>
    <span className="absolute inset-0 bg-[#0E0E11]/40 backdrop-blur-md" />
  </div>
);

ErrorMessage.propTypes = {
  onClose: PropTypes.func.isRequired,
};

const SuccessMessage = () => {
  const ref = useRef(null);

  // Move focus to the confirmation and scroll it into view. On small screens the form is taller
  // than the viewport, so the message could otherwise appear above the submit button, off screen.
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, []);

  return (
    <div
      className="absolute inset-0 z-20 flex items-center justify-center p-5"
      data-test="success-message"
    >
      <div
        className="relative z-10 flex max-w-sm scroll-my-24 flex-col items-center text-center outline-none"
        role="status"
        tabIndex={-1}
        ref={ref}
      >
        <CheckIcon className="size-12 text-green-45 sm:size-10" aria-hidden />
        <h3 className="mt-6 font-title text-[32px] leading-none font-medium tracking-extra-tight sm:mt-5 sm:text-[28px]">
          Message sent
        </h3>
        <p className="mt-3.5 max-w-[300px] leading-tight tracking-extra-tight text-gray-new-70">
          We&apos;ve received your message and will be in touch soon. You don&apos;t need to submit
          the form again.
        </p>
      </div>
      <span className="absolute inset-0 bg-black-pure/90 backdrop-blur-md" />
    </div>
  );
};

const schema = yup
  .object({
    firstname: yup.string().required('Required Field'),
    lastname: yup.string().required('Required Field'),
    email: yup
      .string()
      .email('Please enter a valid email')
      .required('Required Field')
      .test(checkBlacklistEmails({ validation: { useDefaultBlockList: true } })),
    companySize: yup.string().notOneOf(['hidden'], 'Required field'),
    reasonForContact: yup.string().notOneOf(['hidden'], 'Required field'),
    message: yup.string().required('Required Field'),
  })
  .required();

const labelClassName = 'text-[15px] leading-snug tracking-tight text-gray-new-90 md:text-sm';
const inputClassName =
  '!mt-0 !h-11 !rounded-none border-gray-new-20 !bg-black-pure !px-4 !text-base !leading-snug !tracking-tight text-white placeholder:!text-gray-new-50 focus:!border-white';
const textareaClassName = `${inputClassName} !min-h-[132px] !items-start !py-[11px] xl:!min-h-[120px] focus:outline-offset-2 focus:outline-2 focus:outline-primary-1`;

const CONTACT_REASONS = [
  { value: 'Demo/POC', label: 'Demo/POC' },
  { value: 'Enterprise Pricing', label: 'Enterprise Pricing' },
  { value: 'HIPAA', label: 'HIPAA' },
];

const COMPANY_SIZES = [
  { value: '0_1', label: '0-1 Employees' },
  { value: '2_4', label: '2-4 Employees' },
  { value: '5_19', label: '5-19 Employees' },
  { value: '20_99', label: '20-99 Employees' },
  { value: '100_499', label: '100-499 Employees' },
  { value: '500', label: '≥ 500 Employees' },
];

const AZURE_MIGRATION_MESSAGE = "I'd like to migrate my Azure managed account.";

const ContactForm = () => {
  const [formState, setFormState] = useState(FORM_STATES.DEFAULT);
  const [isBroken, setIsBroken] = useState(false);

  const {
    register,
    control,
    reset,
    setValue,
    handleSubmit,
    formState: { isValid, errors },
  } = useForm({
    resolver: yupResolver(schema),
    defaultValues: {
      companySize: 'hidden',
      reasonForContact: 'hidden',
      message: '',
    },
  });

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('message') === 'azure-migration') {
      setValue('message', AZURE_MIGRATION_MESSAGE);
    }
  }, [setValue]);

  useEffect(() => {
    const hasErrors = Object.keys(errors).length > 0;
    if (formState !== FORM_STATES.LOADING && formState !== FORM_STATES.SUCCESS) {
      if (hasErrors) setFormState(FORM_STATES.ERROR);
      else setFormState(FORM_STATES.DEFAULT);
    }
  }, [errors, isValid, formState]);

  const onSubmit = async (data, e) => {
    e.preventDefault();
    const { firstname, lastname, email, companyWebsite, companySize, reasonForContact, message } =
      data;
    const loadingAnimationStartedTime = Date.now();
    setIsBroken(false);
    setFormState(FORM_STATES.LOADING);

    try {
      const eventName = 'Contact Sales Form Submitted';
      const eventProps = {
        email,
        first_name: firstname,
        last_name: lastname,
        company_website: companyWebsite,
        company_size: companySize,
        reason_for_contact: reasonForContact,
        message,
      };

      if (window.zaraz && email) {
        await sendGtagEvent('identify', { email });
        await sendGtagEvent(eventName, eventProps);
      }

      doNowOrAfterSomeTime(() => {
        setFormState(FORM_STATES.SUCCESS);
        reset();
        setIsBroken(false);
      }, loadingAnimationStartedTime);
    } catch (error) {
      if (error.name !== 'AbortError') {
        doNowOrAfterSomeTime(() => {
          setFormState(FORM_STATES.ERROR);
          setIsBroken(true);
        }, 2000);
      }
    }
  };

  const isDisabled = formState === FORM_STATES.LOADING || formState === FORM_STATES.SUCCESS;

  return (
    <form
      className="relative z-10 grid grid-cols-2 gap-6 gap-y-6 overflow-hidden border border-gray-new-20 bg-black-pure/80 px-8 py-7 xl:gap-5 xl:px-7 xl:py-6 lg:max-w-full md:grid-cols-1 md:px-5 md:py-5"
      method="POST"
      id="contact-sales-form"
      data-test="contact-sales-form"
      onSubmit={handleSubmit(onSubmit)}
    >
      <Field
        className="gap-y-2"
        errorTheme="tooltip"
        name="firstname"
        label="First Name*"
        autoComplete="given-name"
        placeholder="Marques"
        theme="transparent"
        labelClassName={labelClassName}
        inputClassName={inputClassName}
        error={errors.firstname?.message}
        isDisabled={isDisabled}
        {...register('firstname')}
      />
      <Field
        className="gap-y-2"
        errorTheme="tooltip"
        name="lastname"
        label="Last Name*"
        autoComplete="family-name"
        placeholder="Hansen"
        theme="transparent"
        labelClassName={labelClassName}
        inputClassName={inputClassName}
        error={errors.lastname?.message}
        isDisabled={isDisabled}
        {...register('lastname')}
      />
      <Field
        className="gap-y-2"
        errorTheme="tooltip"
        name="email"
        label="Work Email*"
        type="email"
        autoComplete="email"
        placeholder="info@acme.com"
        theme="transparent"
        labelClassName={labelClassName}
        inputClassName={inputClassName}
        isDisabled={isDisabled}
        error={errors.email?.message}
        {...register('email')}
      />
      <Field
        className="gap-y-2"
        errorTheme="tooltip"
        name="companyWebsite"
        label="Company Website"
        placeholder="acme.com"
        theme="transparent"
        labelClassName={labelClassName}
        inputClassName={inputClassName}
        isDisabled={isDisabled}
        {...register('companyWebsite')}
      />
      <Controller
        name="reasonForContact"
        control={control}
        render={({ field }) => (
          <SelectField
            {...field}
            className="gap-y-2"
            errorTheme="tooltip"
            label="Reason for Contact*"
            placeholder="Select a reason"
            options={CONTACT_REASONS}
            theme="transparent"
            labelClassName={labelClassName}
            inputClassName={inputClassName}
            isDisabled={isDisabled}
            error={errors.reasonForContact?.message}
          />
        )}
      />
      <Controller
        name="companySize"
        control={control}
        render={({ field }) => (
          <SelectField
            {...field}
            className="gap-y-2"
            errorTheme="tooltip"
            label="Company Size*"
            placeholder="Select company size"
            options={COMPANY_SIZES}
            theme="transparent"
            labelClassName={labelClassName}
            inputClassName={inputClassName}
            isDisabled={isDisabled}
            error={errors.companySize?.message}
          />
        )}
      />
      <Field
        className="relative z-10 col-span-full gap-y-2"
        errorTheme="tooltip"
        name="message"
        label="Message*"
        tag="textarea"
        theme="transparent"
        labelClassName={labelClassName}
        inputClassName={textareaClassName}
        isDisabled={isDisabled}
        error={errors.message?.message}
        placeholder="Your message..."
        {...register('message')}
      />

      <div className="relative z-0 col-span-full mt-1 flex items-end justify-between gap-6 sm:flex-col sm:items-start sm:gap-4">
        <p className="max-w-[300px] text-sm leading-[1.5] tracking-tight text-gray-new-60 sm:max-w-full">
          By submitting you agree to the{' '}
          <Link className="decoration-dashed" to={LINKS.websiteTerms} theme="grey-85-underlined">
            Terms of Use
          </Link>{' '}
          and acknowledge the{' '}
          <Link className="decoration-dashed" to={LINKS.privacyPolicy} theme="grey-85-underlined">
            Privacy Notice
          </Link>
          .
        </p>
        <Button
          className="min-w-[152px] px-10 sm:w-full sm:min-w-0"
          type="submit"
          theme="white-filled"
          size="new"
          disabled={
            formState === FORM_STATES.LOADING ||
            formState === FORM_STATES.SUCCESS ||
            formState === FORM_STATES.ERROR
          }
        >
          {formState === FORM_STATES.SUCCESS ? 'Sent!' : 'Submit'}
        </Button>
      </div>
      <Image
        className="absolute -right-px -bottom-px -z-10 max-w-none"
        src={formPattern}
        alt=""
        width={576}
        height={228}
        priority
      />
      {formState === FORM_STATES.SUCCESS && <SuccessMessage />}
      {isBroken && <ErrorMessage onClose={() => setIsBroken(false)} />}
    </form>
  );
};

export default ContactForm;
