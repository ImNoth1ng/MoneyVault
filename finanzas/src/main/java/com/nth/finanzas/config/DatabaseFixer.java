package com.nth.finanzas.config;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
public class DatabaseFixer implements CommandLineRunner {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Override
    public void run(String... args) {
        try {
            // Filas previas a la columna de versión (bloqueo optimista)
            jdbcTemplate.execute("UPDATE accounts SET version = 0 WHERE version IS NULL");
        } catch (Exception ignored) {
        }
        try {
            jdbcTemplate.execute("ALTER TABLE users MODIFY COLUMN password VARCHAR(255) NULL");
            System.out.println("DB FIX: Made 'password' column nullable.");
        } catch (Exception e) {
            System.out.println("DB FIX INFO: could not modify password - " + e.getMessage());
        }

        try {
            jdbcTemplate.execute("ALTER TABLE users MODIFY COLUMN password_hash VARCHAR(255) NULL");
            System.out.println("DB FIX: Made 'password_hash' column nullable.");
        } catch (Exception e) {
            System.out.println("DB FIX INFO: could not modify password_hash - " + e.getMessage());
        }

        try {
            jdbcTemplate.execute("ALTER TABLE balance_snapshots MODIFY COLUMN account_id BIGINT NULL");
            System.out.println("DB FIX: Made 'account_id' column nullable in balance_snapshots.");
        } catch (Exception e) {
            System.out.println("DB FIX INFO: could not modify balance_snapshots account_id - " + e.getMessage());
        }

        try {
            jdbcTemplate.execute("ALTER TABLE accounts MODIFY COLUMN type ENUM('DEBIT','CREDIT','VALES','CASH','INVESTMENT','REWARDS') NOT NULL");
            System.out.println("DB FIX: accounts.type includes VALES and REWARDS.");
        } catch (Exception e) {
            System.out.println("DB FIX INFO: could not update accounts.type - " + e.getMessage());
        }

        try {
            jdbcTemplate.execute("ALTER TABLE balance_snapshots MODIFY COLUMN snapshot_type ENUM('GLOBAL','ACCOUNT','CREDIT_CARD','CASH','DEBTOR','INVESTMENT','REWARDS') NULL");
            System.out.println("DB FIX: balance_snapshots.snapshot_type includes REWARDS.");
        } catch (Exception e) {
            System.out.println("DB FIX INFO: could not update balance_snapshots.snapshot_type - " + e.getMessage());
        }

        try {
            jdbcTemplate.execute("ALTER TABLE ticket_items ADD COLUMN transaction_id BIGINT NULL");
            System.out.println("DB FIX: Added 'transaction_id' to ticket_items.");
        } catch (Exception e) {
            System.out.println("DB FIX INFO: ticket_items.transaction_id check - " + e.getMessage());
        }
    }
}
