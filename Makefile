# Licensed under the MIT License
# https://github.com/craigahobbs/plunk/blob/main/LICENSE


# Download javascript-build
JAVASCRIPT_BUILD_DIR ?= ../javascript-build
define WGET
ifeq '$$(wildcard $(notdir $(1)))' ''
$$(info Downloading $(notdir $(1)))
$$(shell [ -f $(JAVASCRIPT_BUILD_DIR)/$(notdir $(1)) ] && cp $(JAVASCRIPT_BUILD_DIR)/$(notdir $(1)) . || $(call WGET_CMD, $(1)))
endif
endef
WGET_CMD = if command -v wget >/dev/null 2>&1; then wget -q -c $(1); else curl -f -Os $(1); fi
$(eval $(call WGET, https://craigahobbs.github.io/javascript-build/Makefile.base))
$(eval $(call WGET, https://craigahobbs.github.io/javascript-build/jsdoc.json))


# Set gh-pages source
GHPAGES_SRC := build/app/


# The icon's PNGs (make icons) - published sites link the icon, static/favicon.svg
USE_ICONS := 1
ICONS_SVG := static/favicon.svg


# Include javascript-build
USE_JSDOM := 1
include Makefile.base


# The maintainer's own packages are exempt from the minimum release age
RELEASE_AGE_EXCLUDE := bare-script picosong picovox


# The application is static/ - there is no lib/. It's what's linted, covered, and documented.
LINT_ARGS := static/ test/
C8_ARGS := --100 --all --allowExternal --src static/ --src test/
JSDOC_ARGS := -c jsdoc.json -r README.md static/app/


clean:
	rm -rf Makefile.base jsdoc.json


help:
	@echo '            [app|run]'


.PHONY: app run
run: app
	python3 -m http.server --directory build/app


commit: app
app: build/npm.build
	rm -rf build/app/
	mkdir -p build/app/

    # Copy the application, its static files, and its dependencies - each a package (picosong's has the styles' data,
    # which the application fetches)
	cp -R \
		static/* \
		node_modules/bare-script \
		node_modules/picosong \
		node_modules/picovox \
		build/app/

    # Fix imports - there is no bundler, so a package import is a relative import
	for FILE in `find build/app/*/lib -name '*.js'`; do \
		sed -E -e "s/^import '([^\.])/import '..\/..\/\1/" -e "s/ from '([^\.])/ from '..\/..\/\1/" \
			-e "s/import\('([^\.])/import('..\/..\/\1/" $$FILE > $$FILE.tmp && \
		mv $$FILE.tmp $$FILE; \
	done
	for FILE in `find build/app/app -name '*.js'`; do \
		sed -E -e "s/^import '([^\.])/import '..\/\1/" -e "s/ from '([^\.])/ from '..\/\1/" \
			-e "s/import\('([^\.])/import('..\/\1/" $$FILE > $$FILE.tmp && \
		mv $$FILE.tmp $$FILE; \
	done

    # The service worker's files - what the application loads: its files, and its packages' libraries and data (not
    # their documentation) - and its version, their checksum. A deploy that changes a file is a new version, which a
    # browser installs.
	cd build/app && \
		FILES=`find . -type f ! -name sw.js | sed 's|^\./||' | \
			grep -v -E '^[^/]+/(LICENSE|README\.md|SKILL\.md|package\.json|bin/.*)$$' | sort` && \
		echo "$$FILES" | awk 'BEGIN { printf "[" } { printf "%s\"%s\"", (NR > 1 ? ", " : ""), $$0 } END { print "]" }' \
			> precache.json && \
		VERSION=`cat $$FILES | cksum | cut -d ' ' -f 1` && \
		sed -e "s/^const version = 'development';$$/const version = '$$VERSION';/" sw.js > sw.js.tmp && \
		mv sw.js.tmp sw.js && \
		grep -q "^const version = '$$VERSION';$$" sw.js
