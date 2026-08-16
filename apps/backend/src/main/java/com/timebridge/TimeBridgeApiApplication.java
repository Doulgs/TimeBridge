package com.timebridge;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class TimeBridgeApiApplication {

	public static void main(String[] args) {
		SpringApplication.run(TimeBridgeApiApplication.class, args);
	}

}
