CC ?= cc
CFLAGS ?= -O2 -Wall -Wextra -Wpedantic -D_FORTIFY_SOURCE=2

.PHONY: all clean test
all: build/osp-rclip-runner

build/osp-rclip-runner: native/runner.c
	mkdir -p build
	$(CC) -std=c11 $(CFLAGS) -o $@ $<

test: build/osp-rclip-runner
	node tests/bridge-mock-test.mjs
	node tests/bridge-settings-mock-test.mjs
	bash tests/runner-smoke-test.sh

clean:
	rm -rf build
