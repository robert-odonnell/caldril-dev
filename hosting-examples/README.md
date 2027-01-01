# Caldril hosting examples

[Read the guide](https://caldril.dev/hosting) for the full set of capabilities, grants and host examples.

Put the [Caldril tools](https://caldril.dev/guide#install) on your PATH. Run these commands from this folder. The compiler uses Caldril level 4 by default.

## Find a provider

`Shop.rproj` defines a library that supplies one discount. Compile that library first, then link the program with its object file.

```sh
caldril-compile Shop.rproj -o Shop.rhil
caldril-compile main.ts -r Shop.rhil
caldril-run main.rmod --allow console:write
```

The program prints `10% off`. Change the number in `offers.ts` and repeat all three commands to try a different discount.

## Read a file

```sh
caldril-compile message.ts
caldril-run message.rmod --allow fs:read --allow console:write
```

The program prints `Hello from a file`. Remove `--allow fs:read` and run the second command again to see a missing grant. The file grant applies to the file service. Your host decides which files the service can open.

## Inspect a native call

```sh
caldril-compile catalog.ts
caldril-disassemble catalog.rmod
```

Find `shop.catalog@1`, `Catalog.title` and `CALL_NATIVE` in the listing. The program needs a host that registers this native library and grants the `read` right. The standard command-line runner reports the missing library if you try to run this module there.
