import StitchCustomerAuthFlow from '../../components/auth/StitchCustomerAuthFlow';

export default function VerifyOtpPage() {
  return <StitchCustomerAuthFlow initialStep="otp" embedded />;
}
