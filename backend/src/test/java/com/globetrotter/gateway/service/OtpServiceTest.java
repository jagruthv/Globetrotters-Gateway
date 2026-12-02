package com.globetrotter.gateway.service;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class OtpServiceTest {

    @Mock
    private MailService mailService;

    @InjectMocks
    private OtpService otpService;

    @Test
    @DisplayName("Rejects removed static OTP backdoor and blank inputs")
    void rejectsHardcodedOtpBackdoor() {
        assertThat(otpService.verifyPhoneOtp("9296050995", "5236")).isFalse();
        assertThat(otpService.verifyPhoneOtp("9296050995", "")).isFalse();
        assertThat(otpService.verifyEmailOtp("user@example.com", "123456")).isFalse();
    }

    @Test
    @DisplayName("Omits devCode from API responses when exposeDevCode is false")
    void omitsDevCodeInProductionMode() {
        ReflectionTestUtils.setField(otpService, "exposeDevCode", false);

        Map<String, Object> phoneRes = otpService.sendPhoneOtp("9876543210");
        assertThat(phoneRes).doesNotContainKey("devCode");

        Map<String, Object> emailRes = otpService.sendEmailOtp("visitor@example.com");
        assertThat(emailRes).doesNotContainKey("devCode");
        verify(mailService).sendOtpEmail(anyString(), anyString());
    }
}
