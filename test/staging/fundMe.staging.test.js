const { ethers, deployments, getNamedAccounts, network } = require("hardhat")
const { assert, expect } = require("chai")
const { developmentChains } = require("../../helper-hardhat-config")

//三元操作
developmentChains.includes(network.name)
?describe.skip
: describe("test fundme contract", async function(){

    let fundMe
    let firstAccount

    //beforeEach关键字：在每个it运行之前都会执行一次
    beforeEach(
        async function() {
            // 清除所有部署
            await deployments.fixture(["all"], {
                fallbackToGlobal: true,
                resetMemory: true
            })

            firstAccount = (await getNamedAccounts()).firstAccount
            const fundMeDeployment = await deployments.get("FundMe")
            fundMe = await ethers.getContractAt("FundMe", fundMeDeployment.address)
        }
    )

    //test fund and getFund successfully
    it("test fund and getFund successfully",
        async function() {
            //make sure target reached
            await fundMe.fund({value: ethers.parseEther("0.5")})

            //make sure window closed
            await new Promise(resolve => setTimeout(resolve, 181 * 1000))

            //make sure we can get receipt
            const getFundTx = await fundMe.getFund()
            const getFundReceipt = await getFundTx.wait()
            expect(getFundReceipt)
                .to.be.emit(fundMe, "FundWithdrawByOwner")
                .withArgs(ethers.parseEther("0.5"))
        }
    )

    //test fund and refund successfully
    it("test fund and refund successfully",
        async function () {
            //make sure target not reached
            await fundMe.fund({value: ethers.parseEther("0.1")})

            //make sure window closed
            await new Promise(resolve => setTimeout(resolve, 181 * 1000))

            //make sure we can get receipt
            const reFundTx = await fundMe.refund()
            const refundReceipt = await reFundTx.wait()
            expect(refundReceipt)
                .to.be.emit(fundMe, "RefundByFunder")
                .withArgs(firstAccount, ethers.parseEther("0.1"))
            
        }
    )
})