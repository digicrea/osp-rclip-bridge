#define _XOPEN_SOURCE 700
#define _POSIX_C_SOURCE 200809L

#include <errno.h>
#include <limits.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>

#define RUNNER_VERSION "1.0.0"

static void usage(FILE *stream) {
  fprintf(stream,
    "OSP RClip Runner %s\n"
    "Usage:\n"
    "  osp-rclip-runner --rclip PATH --project-root PATH --query TEXT [--top N]\n"
    "  osp-rclip-runner --version\n",
    RUNNER_VERSION);
}

static const char *option_value(int argc, char **argv, const char *option) {
  for (int i = 1; i < argc; ++i) {
    if (strcmp(argv[i], option) == 0) {
      if (i + 1 >= argc) return NULL;
      return argv[i + 1];
    }
  }
  return NULL;
}

static int fail(const char *message) {
  fprintf(stderr, "osp-rclip-runner: %s\n", message);
  return 2;
}

int main(int argc, char **argv) {
  if (argc == 2 && strcmp(argv[1], "--version") == 0) {
    printf("osp-rclip-runner %s\n", RUNNER_VERSION);
    return 0;
  }

  const char *rclip_arg = option_value(argc, argv, "--rclip");
  const char *root_arg = option_value(argc, argv, "--project-root");
  const char *query = option_value(argc, argv, "--query");
  const char *top_arg = option_value(argc, argv, "--top");
  if (!rclip_arg || !root_arg || !query || query[0] == '\0') {
    usage(stderr);
    return fail("missing required argument");
  }

  /* RClip defaults to 10. Keep the helper's accepted range deliberately
     aligned with the Search extension: one to 99 results. */
  long top = 10;
  if (top_arg) {
    char *end = NULL;
    errno = 0;
    top = strtol(top_arg, &end, 10);
    if (errno != 0 || end == top_arg || *end != '\0' || top < 1 || top > 99)
      return fail("--top must be a whole number between 1 and 99");
  }
  char top_text[3];
  if (snprintf(top_text, sizeof(top_text), "%ld", top) < 1)
    return fail("could not format --top value");

  char rclip_path[PATH_MAX];
  char project_root[PATH_MAX];
  if (!realpath(rclip_arg, rclip_path)) {
    perror("osp-rclip-runner: cannot resolve RClip path");
    return 2;
  }
  if (!realpath(root_arg, project_root)) {
    perror("osp-rclip-runner: cannot resolve project directory");
    return 2;
  }

  struct stat rclip_stat;
  if (stat(rclip_path, &rclip_stat) != 0 || !S_ISREG(rclip_stat.st_mode))
    return fail("RClip path is not a regular file");
  if (access(rclip_path, X_OK) != 0) {
    perror("osp-rclip-runner: RClip is not executable");
    return 2;
  }

  struct stat root_stat;
  if (stat(project_root, &root_stat) != 0 || !S_ISDIR(root_stat.st_mode))
    return fail("project root is not a directory");

  if (chdir(project_root) != 0) {
    perror("osp-rclip-runner: cannot enter project directory");
    return 126;
  }

  /* Replace this helper process with RClip. This keeps stdout/stderr and the
     exit code transparent to Safelight, and lets Safelight's cancellation
     signal reach RClip directly instead of leaving an orphaned child. */
  char *const rclip_argv[] = {
    rclip_path,
    "--json",
    "--top",
    top_text,
    "--",
    (char *)query,
    NULL
  };
  execv(rclip_path, rclip_argv);
  perror("osp-rclip-runner: could not execute RClip");
  return 127;
}
