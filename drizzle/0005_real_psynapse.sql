CREATE TABLE `guest_data_imports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`storageKey` varchar(64) NOT NULL,
	`payload` mediumtext NOT NULL,
	`payloadLength` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `guest_data_imports_id` PRIMARY KEY(`id`),
	CONSTRAINT `guest_data_imports_user_key` UNIQUE(`userId`,`storageKey`)
);
