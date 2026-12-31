"""
ODOP Bharat Anti-Fake Email, Mobile Validator & Gmail SMTP OTP Engine.
- Blocks 100+ disposable / temp-mail domains & suspicious patterns.
- Performs fast async DNS domain reachability verification (skips official seeded officer domain).
- Enforces strict Indian 10-digit mobile number normalization (+91XXXXXXXXXX) & blocks fake patterns.
- Generates CSPRNG 6-digit OTPs (secrets.randbelow), stores only HMAC-SHA256 hashes (zero plaintext OTP in DB).
- Sends real OTP emails via Gmail SMTP STARTTLS (zero extra dependencies — stdlib smtplib).
"""

import asyncio
import hashlib
import hmac
import re
import secrets
import smtplib
import socket
from email.message import EmailMessage
from typing import Tuple

import httpx
from fastapi import HTTPException, status

from config import get_settings

# Official pre-provisioned District Officer domain (seeded via db/seed_officers.py)
_OFFICIAL_OFFICER_DOMAIN = "odopbharat.gov.in"

# Comprehensive blocklist of disposable / temp-mail / burner email providers
_DISPOSABLE_DOMAINS = frozenset({
    "10minutemail.com", "10minutemail.net", "10minutemail.org", "10minemail.com",
    "20minutemail.com", "33mail.com", "anonbox.net", "anonymbox.com", "binkmail.com",
    "bobmail.info", "burnermail.io", "crazymailing.com", "deadaddress.com",
    "discard.email", "discardmail.com", "disposable.com", "disposableemailaddresses.com",
    "disposablemail.com", "dispostable.com", "dodgeit.com", "dropmail.me",
    "emailfake.com", "emailondeck.com", "emailsensei.com", "emailtemporanea.com",
    "emailwarden.com", "example.com", "example.net", "example.org", "fake.com",
    "fakeinbox.com", "fakemail.net", "fakemailgenerator.com", "fastacura.com",
    "filzmail.com", "generator.email", "getairmail.com", "getnada.com",
    "getonemail.com", "grr.la", "guerrillamail.biz", "guerrillamail.com",
    "guerrillamail.de", "guerrillamail.info", "guerrillamail.net", "guerrillamail.org",
    "guerrillamailblock.com", "harakirimail.com", "incognitomail.com", "inboxalias.com",
    "inboxbear.com", "inboxkitten.com", "invalid.com", "jetable.org", "kasmail.com",
    "koszmail.pl", "kurzepost.de", "lhsdv.com", "luxusmail.org", "mail-temporaire.fr",
    "mailcatch.com", "maildrop.cc", "maileater.com", "mailexpire.com", "mailforspam.com",
    "mailin8r.com", "mailinater.com", "mailinator.com", "mailinator.net",
    "mailinator.org", "mailinator2.com", "mailmetrash.com", "mailmoat.com",
    "mailnesia.com", "mailnull.com", "mailpoof.com", "mailsac.com", "mailshell.com",
    "mailsiphon.com", "mailtemp.info", "mailtothis.com", "mailzilla.com",
    "mintemail.com", "moakt.com", "moakt.ws", "mohmal.com", "mt2014.com",
    "mt2015.com", "mytemp.email", "mytrashmail.com", "nada.email", "neverbox.com",
    "no-spam.ws", "nobulk.com", "noclickemail.com", "nogmailspam.info", "nomail.xl.cx",
    "nospam.ze.tc", "nospamfor.us", "nowmymail.com", "objectmail.com", "obobbo.com",
    "oneoffemail.com", "onewaymail.com", "owlpic.com", "pokemail.net", "proxymail.eu",
    "rcpt.at", "recode.me", "recursor.net", "safe-mail.net", "selfdestructingmail.com",
    "sharklasers.com", "shieldedmail.com", "sogetthis.com", "soodonims.com",
    "spam4.me", "spamavert.com", "spambob.com", "spambog.com", "spambox.us",
    "spamcero.com", "spamcorptastic.com", "spamday.com", "spamex.com", "spamfree24.org",
    "spamgourmet.com", "spamherelots.com", "spamhereplease.com", "spamhole.com",
    "spamify.com", "spaminator.de", "spamkill.info", "spaml.com", "spammotel.com",
    "spamobox.com", "spamoff.de", "spamslicer.com", "spamspot.com", "spamthis.co.uk",
    "speed.1s.fr", "superrito.com", "suremail.info", "temp-mail.io", "temp-mail.org",
    "temp-mail.ru", "tempail.com", "tempalias.com", "tempe-mail.com", "tempemail.biz",
    "tempemail.co.za", "tempemail.com", "tempemail.net", "tempinbox.co.uk",
    "tempinbox.com", "tempmail.com", "tempmail.de", "tempmail.eu", "tempmail.it",
    "tempmail.net", "tempmail.org", "tempmail2.com", "tempmailaddress.com",
    "tempmailer.com", "tempmailo.com", "tempomail.fr", "temporarily.de",
    "temporaryemail.net", "temporaryforwarding.com", "temporaryinbox.com",
    "tempr.email", "test.com", "thankyou2010.com", "thisisnotmyrealemail.com",
    "throwawayemailaddress.com", "throwawaymail.com", "tmail.ws", "tmailinator.com",
    "tmailor.com", "tmpmail.net", "tmpmail.org", "tradermail.info", "trash-amil.com",
    "trash-mail.at", "trash-mail.com", "trash-mail.de", "trash2009.com", "trashdevil.com",
    "trashemail.de", "trashmail.at", "trashmail.com", "trashmail.de", "trashmail.me",
    "trashmail.net", "trashmail.org", "trashmailer.com", "trashymail.com",
    "tyldd.com", "uggsrock.com", "upliftnow.com", "venompen.com", "veryrealemail.com",
    "viditag.com", "viewcastmedia.com", "webm4il.info", "wegwerfadresse.de",
    "wegwerfemail.com", "wegwerfemail.de", "wegwerfmail.de", "wegwerfmail.net",
    "wegwerfmail.org", "wh4f.org", "whyspam.me", "willselfdestruct.com", "wuzup.net",
    "yopmail.com", "yopmail.fr", "yopmail.net", "yourdomain.com", "yuurok.com",
    "zehnminuten.de", "zehnminutenmail.de", "zippymail.info", "zoaxe.com",
})

_TEMP_DOMAIN_PATTERN = re.compile(
    r"(tempmail|temp-mail|trashmail|throwaway|disposable|fakeinbox|guerrilla|mailinator|yopmail|10minute|burnermail|spam4me)",
    re.IGNORECASE,
)

_INDIAN_MOBILE_10_RE = re.compile(r"^[6-9][0-9]{9}$")
_BLOCKED_FAKE_MOBILES = frozenset({
    "9876543210", "9876543211", "9123456789", "9000000000", "8000000000",
    "7000000000", "6000000000", "9999999999", "8888888888", "7777777777",
    "6666666666", "9988776655", "9898989898", "9090909090", "8989898989",
})


def _extract_domain(email: str) -> str:
    parts = email.strip().lower().rsplit("@", 1)
    if len(parts) != 2 or not parts[0] or not parts[1] or "." not in parts[1]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid email format. Please enter a real email address.",
        )
    return parts[1]


def _dns_domain_exists(domain: str) -> bool:
    try:
        socket.getaddrinfo(domain, None)
        return True
    except socket.gaierror:
        return False
    except Exception:
        # On unexpected OS/network errors, fail open only for DNS lookup
        return True


async def validate_real_email(email: str, allow_officer_domain: bool = True) -> str:
    """Rejects disposable/temp-mail addresses and nonexistent fake email domains."""
    email_norm = email.strip().lower()
    domain = _extract_domain(email_norm)

    if allow_officer_domain and domain == _OFFICIAL_OFFICER_DOMAIN:
        return email_norm

    # Check exact domain, parent domain (e.g. sub.mailinator.com), and temp-mail patterns
    labels = domain.split(".")
    parent_domain = ".".join(labels[-2:]) if len(labels) >= 2 else domain
    if (
        domain in _DISPOSABLE_DOMAINS
        or parent_domain in _DISPOSABLE_DOMAINS
        or _TEMP_DOMAIN_PATTERN.search(domain)
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Fake or temporary/disposable email detected. Please use a real Gmail or official email address.",
        )

    settings = get_settings()
    if settings.ENABLE_DNS_EMAIL_CHECK:
        try:
            exists = await asyncio.wait_for(asyncio.to_thread(_dns_domain_exists, domain), timeout=2.5)
            if not exists:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Email domain does not exist (fake email detected). Please enter a valid Gmail or active email.",
                )
        except asyncio.TimeoutError:
            # Do not lock out legitimate users on slow DNS; temp-mail blocklist still enforced
            pass

    return email_norm


def normalize_and_validate_indian_mobile(raw_phone: str) -> str:
    """Validates and normalizes an Indian 10-digit mobile number to canonical '+91XXXXXXXXXX'."""
    cleaned = re.sub(r"[\s\-()]+", "", str(raw_phone or "").strip())
    if cleaned.startswith("+91"):
        digits = cleaned[3:]
    elif cleaned.startswith("91") and len(cleaned) == 12:
        digits = cleaned[2:]
    elif cleaned.startswith("0") and len(cleaned) == 11:
        digits = cleaned[1:]
    else:
        digits = cleaned

    if not _INDIAN_MOBILE_10_RE.match(digits):
        raise ValueError("Mobile number must be a valid 10-digit Indian number starting with 6, 7, 8, or 9.")
    if len(set(digits)) == 1 or digits in _BLOCKED_FAKE_MOBILES:
        raise ValueError("Fake or dummy mobile number detected. Please enter your real mobile number.")
    return f"+91{digits}"


def generate_otp_code() -> str:
    """CSPRNG 6-digit numeric OTP."""
    return f"{secrets.randbelow(1_000_000):06d}"


def hash_otp(challenge_id: str, otp_code: str) -> str:
    """Keyed HMAC-SHA256 hash of OTP bound to challenge_id (never stores plaintext OTP)."""
    settings = get_settings()
    msg = f"odop-otp-v1:{challenge_id}:{otp_code.strip()}".encode("utf-8")
    return hmac.new(settings.JWT_SECRET.encode("utf-8"), msg, hashlib.sha256).hexdigest()


def verify_otp_hash(challenge_id: str, otp_code: str, expected_hash: str) -> bool:
    computed = hash_otp(challenge_id, otp_code)
    return hmac.compare_digest(computed, expected_hash)


def mask_email(email: str) -> str:
    local, domain = email.split("@", 1)
    if len(local) <= 2:
        masked_local = local[0] + "*"
    else:
        masked_local = local[:2] + "*" * min(5, len(local) - 2)
    return f"{masked_local}@{domain}"


def _send_smtp_sync(to_email: str, subject: str, body_text: str) -> None:
    settings = get_settings()
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = f"{settings.SMTP_FROM_NAME} <{settings.SMTP_USER}>"
    msg["To"] = to_email
    msg.set_content(body_text)

    with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=12) as server:
        server.ehlo()
        server.starttls()
        server.ehlo()
        server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
        server.send_message(msg)


async def _send_brevo_https(to_email: str, subject: str, body_text: str, sender_email: str) -> None:
    """Sends transactional OTP email over HTTPS (port 443) via Brevo API — works on Render Free Tier."""
    settings = get_settings()
    payload = {
        "sender": {
            "name": settings.SMTP_FROM_NAME,
            "email": sender_email,
        },
        "to": [{"email": to_email}],
        "subject": subject,
        "textContent": body_text,
    }
    headers = {
        "api-key": settings.BREVO_API_KEY.strip(),
        "Content-Type": "application/json",
        "Accept": "application/json",
    }
    async with httpx.AsyncClient(timeout=12.0) as client:
        resp = await client.post("https://api.brevo.com/v3/smtp/email", json=payload, headers=headers)
        if resp.status_code not in (200, 201, 202):
            raise RuntimeError(f"Brevo API error ({resp.status_code})")


async def deliver_otp_email(
    to_email: str,
    otp_code: str,
    purpose: str,
    full_name: str,
) -> Tuple[str, str]:
    """
    Sends 6-digit OTP via Brevo HTTPS API (port 443, Render-compatible) when BREVO_API_KEY is configured,
    or falls back to Gmail SMTP STARTTLS for local development.
    - Production without a working email transport raises 503 (never bypasses OTP).
    - Development without email config falls back to local console preview.
    Returns (delivery_mode, user_message).
    """
    settings = get_settings()
    action_label = "Account Registration" if purpose == "register" else "Secure Login"
    subject = f"ODOP Bharat {action_label} OTP: {otp_code}"
    body = (
        f"Namaste {full_name},\n\n"
        f"Your 6-digit ODOP Bharat verification OTP for {action_label} is:\n\n"
        f"    {otp_code}\n\n"
        f"This OTP is valid for {settings.OTP_EXPIRE_SECONDS // 60} minutes and can only be used once.\n"
        f"Never share this OTP with anyone.\n\n"
        f"— ODOP Bharat Security (Team SigmaShield, Uttar Pradesh)"
    )

    brevo_key = settings.BREVO_API_KEY.strip()
    brevo_sender = (settings.BREVO_SENDER_EMAIL or settings.SMTP_USER).strip()

    # Priority 1: Brevo HTTPS API (Port 443 — bypasses Render Free Tier outbound SMTP block)
    if brevo_key and brevo_sender:
        actual_recipient = to_email
        if to_email.strip().lower().endswith(f"@{_OFFICIAL_OFFICER_DOMAIN}"):
            actual_recipient = (settings.OFFICER_OTP_FORWARD_EMAIL or brevo_sender).strip()
        try:
            await _send_brevo_https(actual_recipient, subject, body, brevo_sender)
            return (
                "brevo_https",
                f"6-digit OTP sent to {mask_email(actual_recipient)}. Please check your inbox (and Spam folder).",
            )
        except Exception as exc:
            if settings.APP_ENV == "production":
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail="Unable to deliver OTP email right now. Please try again shortly.",
                ) from exc
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Brevo HTTPS OTP delivery failed. Verify BREVO_API_KEY and verified BREVO_SENDER_EMAIL.",
            ) from exc

    # Priority 2: Gmail SMTP STARTTLS (works on localhost / non-SMTP-blocked hosts)
    if settings.SMTP_USER.strip() and settings.SMTP_PASSWORD.strip():
        actual_recipient = to_email
        if to_email.strip().lower().endswith(f"@{_OFFICIAL_OFFICER_DOMAIN}"):
            actual_recipient = (settings.OFFICER_OTP_FORWARD_EMAIL or settings.SMTP_USER).strip()
        try:
            await asyncio.to_thread(_send_smtp_sync, actual_recipient, subject, body)
            return (
                "gmail_smtp",
                f"6-digit OTP sent to {mask_email(actual_recipient)}. Please check your Gmail inbox (and Spam folder).",
            )
        except Exception as exc:
            if settings.APP_ENV == "production":
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail="Unable to deliver OTP email right now. Please try again shortly.",
                ) from exc
            # In local dev, surface helpful message if Gmail credentials failed
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail="Gmail SMTP delivery failed. Verify SMTP_USER and Gmail App Password in backend/.env.",
            ) from exc

    if settings.APP_ENV == "production":
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Email OTP service is not configured on server.",
        )

    # Local Development / Demo fallback (never active in production)
    print(f"\n[ODOP DEV OTP] {action_label} for {to_email} -> OTP: {otp_code} (valid {settings.OTP_EXPIRE_SECONDS}s)\n")
    return (
        "dev_console",
        f"Dev Mode: SMTP not set in .env yet — OTP generated for {mask_email(to_email)} (configure Gmail App Password in .env for real email delivery).",
    )
