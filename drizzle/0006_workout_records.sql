ALTER TABLE `workout_sessions` ADD `operationId` varchar(64);--> statement-breakpoint
ALTER TABLE `workout_sessions` ADD `receivedAt` timestamp;--> statement-breakpoint
ALTER TABLE `workout_sessions` ADD `detailsJson` mediumtext;--> statement-breakpoint
ALTER TABLE `workout_sessions` ADD CONSTRAINT `workout_sessions_user_operation` UNIQUE(`userId`,`operationId`);