-- ============================================================
-- REFERENCE ONLY: TiDB Cloud does not support triggers; backend lifecycle writes replace these triggers.
-- PlacementPro – Database Triggers
-- Target: placementpro_db (MySQL 8.0)
-- ============================================================

-- REFERENCE ONLY: TiDB Cloud does not support triggers; backend lifecycle writes replace these triggers.
USE placementpro_db;

DELIMITER $$

-- 1. Trigger: Track Offer Status Changes in offer_history
DROP TRIGGER IF EXISTS trg_after_offer_status_change$$
CREATE TRIGGER trg_after_offer_status_change
AFTER UPDATE ON offers
FOR EACH ROW
BEGIN
    IF OLD.status <> NEW.status THEN
        INSERT INTO offer_history (
            offer_id,
            previous_status,
            new_status,
            remarks,
            changed_by,
            changed_at
        ) VALUES (
            NEW.id,
            OLD.status,
            NEW.status,
            COALESCE(NEW.decision_remarks, 'Status transitioned'),
            NULL,
            CURRENT_TIMESTAMP
        );
    END IF;
END$$

-- 2. Trigger: Synchronize Round Candidate Status When Result Is Inserted
DROP TRIGGER IF EXISTS trg_after_round_result_insert$$
CREATE TRIGGER trg_after_round_result_insert
AFTER INSERT ON round_results
FOR EACH ROW
BEGIN
    IF NEW.is_qualified = TRUE THEN
        UPDATE round_candidates 
        SET status = 'SHORTLISTED' 
        WHERE id = NEW.round_candidate_id;
    ELSE
        UPDATE round_candidates 
        SET status = 'REJECTED' 
        WHERE id = NEW.round_candidate_id;
    END IF;
END$$

-- 3. Trigger: Synchronize Round Candidate Status When Result Is Updated
DROP TRIGGER IF EXISTS trg_after_round_result_update$$
CREATE TRIGGER trg_after_round_result_update
AFTER UPDATE ON round_results
FOR EACH ROW
BEGIN
    IF NEW.is_qualified = TRUE THEN
        UPDATE round_candidates 
        SET status = 'SHORTLISTED' 
        WHERE id = NEW.round_candidate_id;
    ELSE
        UPDATE round_candidates 
        SET status = 'REJECTED' 
        WHERE id = NEW.round_candidate_id;
    END IF;
END$$

-- 4. Trigger: Audit Application Status Updates
DROP TRIGGER IF EXISTS trg_after_application_update$$
CREATE TRIGGER trg_after_application_update
AFTER UPDATE ON applications
FOR EACH ROW
BEGIN
    IF OLD.status <> NEW.status THEN
        INSERT INTO audit_logs (
            user_id,
            user_role,
            action,
            entity,
            entity_id,
            details,
            created_at
        ) VALUES (
            NULL,
            'SYSTEM',
            'APPLICATION_STATUS_CHANGE',
            'applications',
            NEW.id,
            JSON_OBJECT(
                'student_id', NEW.student_id,
                'job_id', NEW.job_id,
                'previous_status', OLD.status,
                'new_status', NEW.status
            ),
            CURRENT_TIMESTAMP
        );
    END IF;
END$$

DELIMITER ;
