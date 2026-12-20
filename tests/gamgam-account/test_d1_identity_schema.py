"""Validate the GAMGAM Account D1 migration using SQLite's compatible SQL engine."""

from pathlib import Path
import sqlite3
import unittest

ROOT = Path(__file__).resolve().parents[2]
MIGRATIONS = [
    ROOT / "apps" / "gamgam-account" / "migrations" / "0001_identity.sql",
    ROOT / "apps" / "gamgam-account" / "migrations" / "0002_action_token_consumption_id.sql",
]


class AccountSchemaTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.db.execute("PRAGMA foreign_keys = ON")
        for migration in MIGRATIONS:
            self.db.executescript(migration.read_text(encoding="utf-8"))

    def tearDown(self):
        self.db.close()

    def insert_account(self, subject="subject_000000000001", email="user@example.com",
                       verified_at=110, status="active"):
        self.db.execute(
            "INSERT INTO gamgam_accounts VALUES(?,?,?,?,?,?)",
            (subject, email, verified_at, status, 100, 110),
        )

    def test_migration_creates_all_identity_tables(self):
        names = {row[0] for row in self.db.execute(
            "SELECT name FROM sqlite_master WHERE type='table'"
        )}
        self.assertTrue({
            "gamgam_accounts", "gamgam_credentials", "gamgam_sessions",
            "gamgam_action_tokens", "gamgam_authorization_codes",
        }.issubset(names))

    def test_account_email_is_unique_and_active_requires_verification(self):
        self.db.execute(
            "INSERT INTO gamgam_accounts VALUES(?,?,?,?,?,?)",
            ("subject_000000000001", "user@example.com", None,
             "pending_verification", 100, 100),
        )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO gamgam_accounts VALUES(?,?,?,?,?,?)",
                ("subject_000000000002", "user@example.com", None,
                 "pending_verification", 100, 100),
            )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "UPDATE gamgam_accounts SET status='active' WHERE subject=?",
                ("subject_000000000001",),
            )

    def test_credentials_and_sessions_are_cascaded_with_account(self):
        subject = "subject_000000000001"
        self.insert_account(subject=subject)
        self.db.execute(
            "INSERT INTO gamgam_credentials VALUES(?,?,?,?)",
            (subject, "not-a-real-password-hash-for-schema-test", "test-only", 110),
        )
        self.db.execute(
            "INSERT INTO gamgam_sessions(session_hash,subject,created_at,expires_at,revoked_at) VALUES(?,?,?,?,NULL)",
            ("A" * 43, subject, 110, 200),
        )
        self.db.execute("DELETE FROM gamgam_accounts WHERE subject=?", (subject,))
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM gamgam_credentials").fetchone()[0], 0)
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM gamgam_sessions").fetchone()[0], 0)

    def test_action_token_purpose_constraint_rejects_unknown_purpose(self):
        subject = "subject_000000000001"
        self.insert_account(subject=subject)
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO gamgam_action_tokens(token_hash,subject,purpose,created_at,expires_at,consumed_at) VALUES(?,?,?,?,?,NULL)",
                ("B" * 43, subject, "login", 120, 180),
            )

    def test_authorization_code_requires_an_existing_account(self):
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO gamgam_authorization_codes VALUES(?,?,?,?,?,?,?,NULL)",
                ("C" * 43, "client", "https://example.com/callback", "D" * 43,
                 "missing_subject", 120, 180),
            )

    def test_sessions_tokens_and_authorization_codes_require_positive_lifetime(self):
        subject = "subject_000000000001"
        self.insert_account(subject=subject)
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO gamgam_sessions(session_hash,subject,created_at,expires_at,revoked_at) VALUES(?,?,?,?,NULL)",
                ("E" * 43, subject, 120, 120),
            )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO gamgam_action_tokens(token_hash,subject,purpose,created_at,expires_at,consumed_at) VALUES(?,?,?,?,?,NULL)",
                ("F" * 43, subject, "password_reset", 120, 120),
            )
        with self.assertRaises(sqlite3.IntegrityError):
            self.db.execute(
                "INSERT INTO gamgam_authorization_codes VALUES(?,?,?,?,?,?,?,NULL)",
                ("G" * 43, "client", "https://example.com/callback", "H" * 43,
                 subject, 120, 120),
            )


if __name__ == "__main__":
    unittest.main()
